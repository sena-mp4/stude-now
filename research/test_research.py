from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

RESEARCH_DIR = Path(__file__).resolve().parent
if str(RESEARCH_DIR) not in sys.path:
    sys.path.insert(0, str(RESEARCH_DIR))

from agents.monday_brief import render_monday_brief
from agents.pricing_monitor import diff_price_lines, extract_price_lines, run_pricing_monitor
from agents.requests_tracker import run_requests_tracker
from agents.reviews_monitor import parse_app_store_rss, run_reviews_monitor
from contracts import ResearchRunReport
from run_research import _parse_args, run_pipeline
from storage import ResearchStorage


class ResearchPipelineTests(unittest.TestCase):
    def test_extract_and_diff_price_lines(self) -> None:
        md = """
        # Pricing
        [Free forever](/start)
        Pro plan: **$8/month**
        Annual plan: $96/year
        Just a generic paragraph with no pricing info here.
        """
        lines = extract_price_lines(md)
        self.assertTrue(any("$8/month" in line for line in lines))
        self.assertTrue(any("$96/year" in line for line in lines))
        self.assertFalse(any("generic paragraph" in line for line in lines))

        added, removed = diff_price_lines(
            ["Pro plan: $8/month", "Legacy: $5/month"],
            ["Pro plan: $10/month", "Legacy: $5/month"],
        )
        self.assertEqual(added, ["Pro plan: $10/month"])
        self.assertEqual(removed, ["Pro plan: $8/month"])

    def test_pricing_baseline_unchanged_and_changed(self) -> None:
        targets = [{"id": "demo", "name": "DemoApp", "market": "global", "url": "https://example.com/pricing"}]
        with tempfile.TemporaryDirectory() as tmp:
            storage = ResearchStorage(Path(tmp) / "test.db")

            r1 = run_pricing_monitor(
                targets,
                storage,
                run_id="r1",
                dry_run_fixtures={"demo": "Pro: $8/month\nFree plan\n"},
            )
            self.assertEqual(r1.targets[0].status, "baseline")

            r2 = run_pricing_monitor(
                targets,
                storage,
                run_id="r2",
                dry_run_fixtures={"demo": "Pro: $8/month\nFree plan\n"},
            )
            self.assertEqual(r2.targets[0].status, "unchanged")

            r3 = run_pricing_monitor(
                targets,
                storage,
                run_id="r3",
                dry_run_fixtures={"demo": "Pro: $12/month\nFree plan\n"},
            )
            self.assertEqual(r3.targets[0].status, "changed")
            self.assertEqual(r3.changed_count, 1)
            self.assertIn("Pro: $12/month", r3.targets[0].added_lines)
            self.assertIn("Pro: $8/month", r3.targets[0].removed_lines)

    def test_parse_app_store_rss_handles_single_dict_and_drops_author(self) -> None:
        target = {"id": "app-us", "name": "App", "country": "us", "market": "global"}
        single_payload = {
            "feed": {
                "entry": {
                    "id": {"label": "rev-101"},
                    "im:rating": {"label": "2"},
                    "title": {"label": "Too expensive"},
                    "content": {"label": "Wish it had Anki export."},
                    "im:version": {"label": "1.2"},
                    "updated": {"label": "2026-12-20T00:00:00Z"},
                    "author": {"name": {"label": "Jane Doe"}},
                }
            }
        }
        items = parse_app_store_rss(single_payload, target)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0].review_id, "rev-101")
        self.assertNotIn("author", items[0].model_dump())

    def test_reviews_dedup_and_requests_ranking(self) -> None:
        targets = [{"id": "quizlet-us", "name": "Quizlet", "country": "us", "market": "global"}]
        themes = [
            {
                "id": "pricing_paywall",
                "label": "Paywall",
                "stude_angle": "17d trial",
                "keywords": ["paywall", "expensive"],
            },
            {
                "id": "anki_export",
                "label": "Anki",
                "stude_angle": "CSV export",
                "keywords": ["anki"],
            },
        ]
        fixture = {
            "quizlet-us": {
                "feed": {
                    "entry": [
                        {
                            "id": {"label": "dup-1"},
                            "im:rating": {"label": "1"},
                            "title": {"label": "Paywall"},
                            "content": {"label": "Too expensive paywall before exam."},
                        },
                        {
                            "id": {"label": "dup-2"},
                            "im:rating": {"label": "2"},
                            "title": {"label": "Expensive"},
                            "content": {"label": "Another paywall issue."},
                        },
                        {
                            "id": {"label": "dup-3"},
                            "im:rating": {"label": "3"},
                            "title": {"label": "Anki"},
                            "content": {"label": "Missing Anki export."},
                        },
                    ]
                }
            }
        }
        with tempfile.TemporaryDirectory() as tmp:
            storage = ResearchStorage(Path(tmp) / "reviews.db")
            first = run_reviews_monitor(targets, themes, storage, dry_run_fixtures=fixture)
            second = run_reviews_monitor(targets, themes, storage, dry_run_fixtures=fixture)
            self.assertEqual(first.total_new, 3)
            self.assertEqual(second.total_new, 0)

            req = run_requests_tracker(first, themes, {}, dry_run=True)
            self.assertEqual(req.themes[0].theme_id, "pricing_paywall")
            self.assertEqual(req.themes[0].negative_mentions, 2)
            self.assertFalse(req.internal_snapshot.available)

    def test_keyword_boundary_avoids_short_substrings(self) -> None:
        from agents.reviews_monitor import _match_themes_for_text

        themes = [
            {"id": "ads", "keywords": ["ad", "ads", "ui"]},
            {"id": "ai", "keywords": ["ai", "memoriz"]},
        ]
        # Should NOT match 'ad' in 'read/advancing', 'ui' in 'quizlet', or 'ai' in 'paid'.
        self.assertEqual(_match_themes_for_text("I read paid quizlet auto advancing", themes), [])
        # Should match exact short words and longer stems.
        self.assertEqual(_match_themes_for_text("Too many ads and AI helps memorize", themes), ["ads", "ai"])

    def test_dry_run_pipeline_end_to_end(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db_path = str(Path(tmp) / "e2e.db")
            args = _parse_args(["--dry-run", "--db-path", db_path])
            report = run_pipeline(args)
            self.assertIsInstance(report, ResearchRunReport)
            self.assertEqual(report.mode, "dry-run")
            self.assertIsNotNone(report.brief_path)
            brief_text = Path(report.brief_path).read_text(encoding="utf-8")
            self.assertIn("# Monday Brief — Research `stude.now`", brief_text)
            self.assertIn("## 1. Alertas de Pricing", brief_text)
            self.assertIn("## 2. Radar de Reviews", brief_text)
            self.assertIn("## 3. O que Estudantes Pedem", brief_text)
            self.assertIn("## 4. Saúde da Coleta", brief_text)
            dossier_path = RESEARCH_DIR / "output" / "latest-dossier.json"
            self.assertTrue(dossier_path.is_file())
            dossier_bytes = dossier_path.stat().st_size
            self.assertLessEqual(dossier_bytes, 12000)
            dossier = json.loads(dossier_path.read_text(encoding="utf-8"))
            self.assertIn("pricing", dossier)
            self.assertIn("reviews", dossier)
            self.assertIn("top_themes", dossier)


if __name__ == "__main__":
    unittest.main()
