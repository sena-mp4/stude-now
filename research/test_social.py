from __future__ import annotations

import json
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

RESEARCH_DIR = Path(__file__).resolve().parent
if str(RESEARCH_DIR) not in sys.path:
    sys.path.insert(0, str(RESEARCH_DIR))

from agents.social_monitor import (
    DEFAULT_SOCIAL_TARGETS_PATH,
    MAX_DOSSIER_BYTES_HARD,
    RawSocialItem,
    SocialDedupStore,
    SocialMonitorReport,
    SocialSignal,
    SocialSourceStatus,
    build_social_dossier,
    parse_appstore_social_payload,
    parse_devto_payload,
    parse_discourse_search_payload,
    parse_fxtwitter_payload,
    parse_fxtwitter_profile,
    parse_hn_algolia_payload,
    parse_producthunt_atom,
    parse_reddit_json_payload,
    run_social_monitor,
    sanitize_url,
    score_raw_item,
    scrub_pii,
    write_social_dossier,
)
from run_research import _parse_args, run_pipeline


class SocialMonitorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.config = json.loads(DEFAULT_SOCIAL_TARGETS_PATH.read_text(encoding="utf-8"))
        cls.now = datetime(2026, 12, 29, 12, 0, 0, tzinfo=timezone.utc)

    def test_pii_scrubbing_and_url_sanitization(self) -> None:
        raw = "Ping @john_doe or mail alice@example.com or call +55 11 99999-8888 via <a href='x'>link</a>"
        cleaned = scrub_pii(raw)
        self.assertNotIn("@john_doe", cleaned)
        self.assertNotIn("alice@example.com", cleaned)
        self.assertNotIn("99999-8888", cleaned)
        self.assertNotIn("<a ", cleaned)
        self.assertIn("[user]", cleaned)
        self.assertIn("[redacted-email]", cleaned)

        self.assertEqual(
            sanitize_url("https://dev.to/alice123/some-article-slug", platform="devto"),
            "https://dev.to/t/edtech",
        )
        self.assertEqual(
            sanitize_url("https://example.com/post?utm_source=x&token=secret123&id=4", platform="hn"),
            "https://example.com/post?token=redacted&id=4",
        )

    def test_relevance_filter_drops_noise_and_scores_hot_warm_cold(self) -> None:
        # Unrelated substring hit must be rejected by binary fit gate.
        noise = RawSocialItem(
            raw_id="noise-1",
            platform="hn",
            source_id="hn-test",
            published_at=self.now.isoformat(),
            title="Springer Nature serves millions of PDFs",
            body="Serving large documents at scale.",
            url="https://news.ycombinator.com/item?id=1",
        )
        self.assertIsNone(score_raw_item(noise, self.config, now=self.now))

        # High intent + competitor pain + timing + recent = HOT (>=75).
        hot_item = RawSocialItem(
            raw_id="hot-1",
            platform="hn",
            source_id="hn-test",
            published_at=(self.now - timedelta(hours=12)).isoformat(),
            title="Looking for a Quizlet alternative with FSRS flashcards before finals",
            body="Quizlet paywall is too expensive before exams; need Anki CSV export.",
            url="https://news.ycombinator.com/item?id=2",
            engagement={"points": 30, "comments": 15},
        )
        hot_sig = score_raw_item(hot_item, self.config, now=self.now)
        self.assertIsNotNone(hot_sig)
        self.assertEqual(hot_sig.tier, "HOT")
        self.assertGreaterEqual(hot_sig.score, 75)
        self.assertEqual(hot_sig.recency_factor, 1.0)
        self.assertEqual(hot_sig.signal_type, "buying_signal")
        self.assertIn("Quizlet", hot_sig.competitors)

        # Very old low-momentum post = COLD (<45) via recency multiplier 0.3.
        cold_item = RawSocialItem(
            raw_id="cold-1",
            platform="hn",
            source_id="hn-test",
            published_at=(self.now - timedelta(days=120)).isoformat(),
            title="Flashcards app idea",
            body="Thinking about spaced repetition.",
            url="https://news.ycombinator.com/item?id=3",
        )
        cold_sig = score_raw_item(cold_item, self.config, now=self.now)
        self.assertIsNotNone(cold_sig)
        self.assertEqual(cold_sig.recency_factor, 0.3)
        self.assertEqual(cold_sig.tier, "COLD")
        self.assertLess(cold_sig.score, 45)

    def test_all_source_parsers_drop_author_pii(self) -> None:
        fx = parse_fxtwitter_payload(
            {
                "tweet": {
                    "id": "123",
                    "text": "Quizlet paywall rant",
                    "created_at": self.now.isoformat(),
                    "likes": 10,
                    "replies": 2,
                    "views": 500,
                    "author": {"name": "PII_NAME", "screen_name": "PII_HANDLE"},
                }
            },
            "x-test",
        )
        self.assertEqual(len(fx), 1)
        self.assertEqual(fx[0].url, "https://x.com/i/web/status/123")
        self.assertNotIn("PII_NAME", fx[0].model_dump_json())

        prof = parse_fxtwitter_profile(
            {
                "code": 200,
                "user": {
                    "screen_name": "remnote",
                    "name": "RemNote",
                    "followers": 11361,
                    "following": 9,
                    "tweets": 2018,
                    "likes": 1410,
                    "description": "All-in-One learning tool @someone test@example.com",
                },
            }
        )
        self.assertIsNotNone(prof)
        self.assertEqual(prof.handle, "remnote")
        self.assertEqual(prof.followers, 11361)
        self.assertNotIn("@someone", prof.bio)
        self.assertNotIn("test@example.com", prof.bio)

        hn = parse_hn_algolia_payload(
            {
                "hits": [
                    {
                        "objectID": "456",
                        "title": "Quizlet alternative",
                        "story_text": "Need FSRS",
                        "created_at": self.now.isoformat(),
                        "points": 12,
                        "num_comments": 4,
                        "author": "PII_HN_USER",
                        "_tags": ["story", "author_PII_HN_USER"],
                    }
                ]
            },
            "hn-test",
        )
        self.assertEqual(len(hn), 1)
        self.assertNotIn("PII_HN_USER", hn[0].model_dump_json())

        rd = parse_reddit_json_payload(
            {
                "data": {
                    "children": [
                        {
                            "data": {
                                "id": "rd1",
                                "title": "Anki vs Quizlet",
                                "selftext": "Too expensive",
                                "author": "PII_REDDITOR",
                                "created_utc": self.now.timestamp(),
                                "permalink": "/r/Anki/comments/rd1/test/",
                                "ups": 20,
                                "num_comments": 5,
                            }
                        }
                    ]
                }
            },
            "rd-test",
        )
        self.assertEqual(len(rd), 1)
        self.assertNotIn("PII_REDDITOR", rd[0].model_dump_json())

        ph = parse_producthunt_atom(
            f'<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>ph1</id><title>FlashAI</title>'
            f'<published>{self.now.isoformat()}</published><link href="https://www.producthunt.com/products/flashai"/>'
            f'<content>&lt;p&gt;Quiz flashcards&lt;/p&gt;</content><author><name>PII_MAKER</name></author></entry></feed>',
            "ph-test",
        )
        self.assertEqual(len(ph), 1)
        self.assertNotIn("PII_MAKER", ph[0].model_dump_json())

        dc = parse_discourse_search_payload(
            {
                "topics": [{"id": 9, "title": "Anki paywall", "slug": "anki-paywall", "posts_count": 5}],
                "posts": [{"id": 99, "topic_id": 9, "username": "PII_DC", "name": "PII_DC_NAME", "blurb": "Expensive"}],
                "users": [{"username": "PII_DC"}],
            },
            base_url="https://forums.ankiweb.net",
            source_id="dc-test",
        )
        self.assertEqual(len(dc), 1)
        self.assertNotIn("PII_DC", dc[0].model_dump_json())

        dv = parse_devto_payload(
            [
                {
                    "id": 77,
                    "title": "FSRS flashcards",
                    "description": "Study faster",
                    "url": "https://dev.to/privateuser/fsrs-flashcards",
                    "published_at": self.now.isoformat(),
                    "public_reactions_count": 8,
                    "comments_count": 2,
                    "user": {"name": "PII_DEVTO", "username": "privateuser"},
                }
            ],
            "devto-test",
        )
        self.assertEqual(len(dv), 1)
        self.assertNotIn("PII_DEVTO", dv[0].model_dump_json())

        ap = parse_appstore_social_payload(
            {
                "feed": {
                    "entry": {
                        "id": {"label": "rv1"},
                        "im:rating": {"label": "1"},
                        "title": {"label": "Paywall"},
                        "content": {"label": "Caro demais"},
                        "updated": {"label": self.now.isoformat()},
                        "author": {"name": {"label": "PII_REVIEWER"}},
                    }
                }
            },
            {"id": "as-test", "name": "Passei Direto", "app_id": "734497233", "country": "br", "market": "br"},
        )
        self.assertEqual(len(ap), 1)
        self.assertNotIn("PII_REVIEWER", ap[0].model_dump_json())

    def test_dry_run_dedup_and_clean_sqlite_close(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / "social.db"
            first = run_social_monitor(self.config, db_path=db_path, dry_run=True, now=self.now)
            self.assertEqual(first.mode, "dry-run")
            self.assertGreater(first.total_relevant, 0)
            self.assertEqual(first.total_new, first.total_relevant)
            self.assertTrue(any(s.status == "blocked" for s in first.sources))
            self.assertEqual(first.cold_dropped, 1)

            second = run_social_monitor(self.config, db_path=db_path, dry_run=True, now=self.now)
            self.assertEqual(second.total_new, 0)

            out_path = Path(tmp) / "social-dossier.json"
            size_bytes = write_social_dossier(first, out_path)
            self.assertLessEqual(size_bytes, MAX_DOSSIER_BYTES_HARD)
            raw_text = out_path.read_text(encoding="utf-8")
            self.assertNotIn("SHOULD_DROP", raw_text)
            self.assertNotIn("email@example.com", raw_text)
            dossier = json.loads(raw_text)
            self.assertTrue(dossier["zero_pii"])
            self.assertEqual(dossier["cost_brl"], 0.0)
            self.assertIn("signals", dossier)
            self.assertIn("buying_signals", dossier)
            self.assertIn("competitor_pains", dossier)
            self.assertIn("viral_angles", dossier)
            self.assertIn("sales_opportunities", dossier)
            self.assertTrue(any(d["status"] == "blocked" for d in dossier["degraded_sources"]))
            # TemporaryDirectory exiting verifies Windows SQLite file handles are fully closed.

    def test_dossier_hard_size_cap_under_large_input(self) -> None:
        signals = [
            SocialSignal(
                signal_id=f"hn-{i:04d}",
                platform="hn",
                source_id="hn-quizlet-alt",
                market="global",
                signal_type=("buying_signal" if i % 4 == 0 else "competitor_pain" if i % 4 == 1 else "viral_angle" if i % 4 == 2 else "sales_opportunity"),
                score=max(45, 99 - i),
                tier=("HOT" if 99 - i >= 75 else "WARM"),
                base_score=90,
                recency_factor=1.0,
                age_days=1,
                title=f"Very long signal title about Quizlet paywall and Anki FSRS export #{i} " + ("x" * 60),
                snippet="Detailed pain description repeated to stress test compaction logic. " * 4,
                url=f"https://news.ycombinator.com/item?id={10000 + i}",
                competitors=["Quizlet", "Anki", "RemNote"],
                themes=["pricing_paywall", "anki_export_sync"],
                stude_angle="Trial reverso 17d sem cartão + exportação CSV Anki grátis.",
                engagement={"points": 50 + i, "comments": 20 + i},
            )
            for i in range(60)
        ]
        report = SocialMonitorReport(
            ran_at=self.now.isoformat(),
            mode="dry-run",
            sources=[
                SocialSourceStatus(source_id=f"src-{i}", name=f"Src {i}", platform="hn", status="blocked", http_status=403, note="Blocked " * 10)
                for i in range(25)
            ],
            signals=signals,
            total_fetched=100,
            total_relevant=60,
            total_new=60,
        )
        dossier = build_social_dossier(report, max_bytes=7800)
        encoded = json.dumps(dossier, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.assertLessEqual(len(encoded), MAX_DOSSIER_BYTES_HARD)

    def test_run_research_agents_social_hookup(self) -> None:
        live_social_dossier = RESEARCH_DIR / "output" / "social-dossier.json"
        before_bytes = live_social_dossier.read_bytes() if live_social_dossier.is_file() else None
        with tempfile.TemporaryDirectory() as tmp:
            db_path = str(Path(tmp) / "hookup.db")
            social_out = Path(tmp) / "social-dossier.json"
            args = _parse_args(
                ["--dry-run", "--agents", "social", "--db-path", db_path, "--social-output", str(social_out)]
            )
            run_pipeline(args)
            self.assertTrue(social_out.is_file())
            self.assertLessEqual(social_out.stat().st_size, MAX_DOSSIER_BYTES_HARD)
            data = json.loads(social_out.read_text(encoding="utf-8"))
            self.assertEqual(data["mode"], "dry-run")
            self.assertTrue(data["zero_pii"])
        after_bytes = live_social_dossier.read_bytes() if live_social_dossier.is_file() else None
        self.assertEqual(before_bytes, after_bytes)

    def test_static_safety_invariants(self) -> None:
        src = (RESEARCH_DIR / "agents" / "social_monitor.py").read_text(encoding="utf-8")
        self.assertIn('SCRAPLING_INTERNAL_REQUESTS", "0"', src)
        self.assertNotIn("solve_cloudflare=True", src)
        self.assertNotIn("solve_cloudflare = True", src)


if __name__ == "__main__":
    unittest.main()
