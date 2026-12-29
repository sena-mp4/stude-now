from __future__ import annotations

import argparse
import json
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

RESEARCH_DIR = Path(__file__).resolve().parent
REPO_ROOT = RESEARCH_DIR.parent
if str(RESEARCH_DIR) not in sys.path:
    sys.path.insert(0, str(RESEARCH_DIR))

from agents.monday_brief import render_monday_brief, send_brief_email, synthesize_with_gemini
from agents.pricing_monitor import run_pricing_monitor
from agents.requests_tracker import run_requests_tracker
from agents.reviews_monitor import run_reviews_monitor
from contracts import ResearchRunReport
from storage import ResearchStorage

DEFAULT_TARGETS_PATH = RESEARCH_DIR / "targets.json"
DEFAULT_FIXTURES_PATH = RESEARCH_DIR / "fixtures" / "sample_data.json"
DEFAULT_OUTPUT_DIR = RESEARCH_DIR / "output"
DEFAULT_DB_PATH = DEFAULT_OUTPUT_DIR / "research.db"


def _configure_utf8_stdout() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8")
        except Exception:
            pass


def _load_env_file(path: Path) -> dict[str, str]:
    merged = dict(os.environ)
    if not path.is_file():
        return merged
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in merged:
            merged[key] = value
    return merged


def _filter_by_market(items: list[dict], market: str) -> list[dict]:
    if market == "all":
        return items
    return [item for item in items if item.get("market") == market]


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="stude.now Research department runner")
    parser.add_argument("--dry-run", action="store_true", help="Use local fixtures (zero network).")
    parser.add_argument(
        "--agents",
        default="pricing,reviews,requests,brief",
        help="Comma-separated list: pricing,reviews,requests,brief,social",
    )
    parser.add_argument(
        "--market",
        choices=("all", "global", "br"),
        default="all",
        help="Filter targets by market.",
    )
    parser.add_argument(
        "--write-docs",
        action="store_true",
        help="Also write brief to docs/research/briefs/YYYY-MM-DD-monday-brief.md.",
    )
    parser.add_argument(
        "--with-gemini",
        action="store_true",
        help="Add optional Gemini executive synthesis (requires GEMINI_API_KEY).",
    )
    parser.add_argument(
        "--send-email",
        action="store_true",
        help="Send brief via Resend (requires RESEND_API_KEY and RESEARCH_BRIEF_TO).",
    )
    parser.add_argument(
        "--db-path",
        default=str(DEFAULT_DB_PATH),
        help="Override SQLite DB path.",
    )
    parser.add_argument(
        "--social-output",
        default=None,
        help="Override social-dossier.json output path.",
    )
    return parser.parse_args(argv)


def run_pipeline(args: argparse.Namespace) -> ResearchRunReport:
    targets_data = json.loads(DEFAULT_TARGETS_PATH.read_text(encoding="utf-8"))
    env_vars = _load_env_file(REPO_ROOT / ".env.local")
    selected_agents = {a.strip().lower() for a in args.agents.split(",") if a.strip()}
    fixtures = (
        json.loads(DEFAULT_FIXTURES_PATH.read_text(encoding="utf-8"))
        if args.dry_run
        else None
    )

    now = datetime.now(timezone.utc)
    ran_at = now.isoformat()
    date_label = ran_at[:10]
    run_id = f"{now.strftime('%Y%m%dT%H%M%SZ')}-{uuid.uuid4().hex[:6]}"
    mode = "dry-run" if args.dry_run else "live"

    storage = ResearchStorage(args.db_path)

    pricing_report = None
    if "pricing" in selected_agents:
        pricing_targets = _filter_by_market(targets_data["pricing_targets"], args.market)
        pricing_report = run_pricing_monitor(
            pricing_targets,
            storage,
            run_id=run_id,
            dry_run_fixtures=fixtures["pricing_markdown"] if fixtures else None,
        )

    reviews_report = None
    if "reviews" in selected_agents:
        review_targets = _filter_by_market(targets_data["review_targets"], args.market)
        reviews_report = run_reviews_monitor(
            review_targets,
            targets_data["request_themes"],
            storage,
            dry_run_fixtures=fixtures["review_feeds"] if fixtures else None,
        )

    requests_report = None
    if "requests" in selected_agents:
        requests_report = run_requests_tracker(
            reviews_report,
            targets_data["request_themes"],
            env_vars,
            dry_run=args.dry_run,
        )

    report = ResearchRunReport(
        run_id=run_id,
        ran_at=ran_at,
        mode=mode,
        market=args.market,
        pricing=pricing_report,
        reviews=reviews_report,
        requests=requests_report,
    )

    if args.with_gemini and not args.dry_run:
        api_key = (env_vars.get("GEMINI_API_KEY") or "").strip()
        model = (env_vars.get("GEMINI_MODEL") or "gemini-3.5-flash-lite").strip()
        if api_key:
            report.gemini_synthesis = synthesize_with_gemini(report, api_key, model)

    brief_markdown = ""
    if "brief" in selected_agents:
        brief_markdown = render_monday_brief(report, targets_data["stude_now_plans_ref"])
        brief_file = DEFAULT_OUTPUT_DIR / "briefs" / f"{date_label}-monday-brief.md"
        brief_file.parent.mkdir(parents=True, exist_ok=True)
        brief_file.write_text(brief_markdown, encoding="utf-8")
        report.brief_path = str(brief_file)

        if args.write_docs:
            docs_file = REPO_ROOT / "docs" / "research" / "briefs" / f"{date_label}-monday-brief.md"
            docs_file.parent.mkdir(parents=True, exist_ok=True)
            docs_file.write_text(brief_markdown, encoding="utf-8")
            report.docs_brief_path = str(docs_file)

        if args.send_email and not args.dry_run:
            resend_key = (env_vars.get("RESEND_API_KEY") or "").strip()
            to_email = (env_vars.get("RESEARCH_BRIEF_TO") or "").strip()
            from_email = (env_vars.get("RESEND_FROM_EMAIL") or "stude.now <onboarding@resend.dev>").strip()
            if resend_key and to_email:
                report.email_sent = send_brief_email(
                    brief_markdown,
                    to_email=to_email,
                    api_key=resend_key,
                    from_email=from_email,
                    date_label=date_label,
                )

    social_report = None
    social_dossier_bytes: int | None = None
    social_dossier_path = (
        Path(args.social_output)
        if getattr(args, "social_output", None)
        else DEFAULT_OUTPUT_DIR / "social-dossier.json"
    )
    if "social" in selected_agents:
        from agents.social_monitor import (
            DEFAULT_SOCIAL_TARGETS_PATH,
            run_social_monitor,
            write_social_dossier,
        )

        social_config = json.loads(DEFAULT_SOCIAL_TARGETS_PATH.read_text(encoding="utf-8"))
        social_report = run_social_monitor(
            social_config,
            db_path=args.db_path,
            market=args.market,
            dry_run=args.dry_run,
        )
        social_dossier_bytes = write_social_dossier(
            social_report,
            social_dossier_path,
            max_bytes=int(social_config.get("max_dossier_bytes", 7800)),
        )
        print(
            "[social] "
            f"sources_ok={sum(1 for s in social_report.sources if s.status == 'ok')} "
            f"blocked={sum(1 for s in social_report.sources if s.status == 'blocked')} "
            f"relevant={social_report.total_relevant} new={social_report.total_new} "
            f"dossier_bytes={social_dossier_bytes}"
        )

    runs_dir = DEFAULT_OUTPUT_DIR / "runs"
    runs_dir.mkdir(parents=True, exist_ok=True)
    run_json_path = runs_dir / f"{run_id}.json"
    run_json_path.write_text(
        report.model_dump_json(indent=2),
        encoding="utf-8",
    )

    if selected_agents & {"pricing", "reviews", "requests", "brief"}:
        dossier = _build_compact_dossier(report, targets_data["stude_now_plans_ref"])
        dossier_path = DEFAULT_OUTPUT_DIR / "latest-dossier.json"
        dossier_path.parent.mkdir(parents=True, exist_ok=True)
        dossier_path.write_text(
            json.dumps(dossier, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    run_summary = {
        "market": args.market,
        "pricing_changed": pricing_report.changed_count if pricing_report else None,
        "pricing_blocked": pricing_report.blocked_count if pricing_report else None,
        "reviews_fetched": reviews_report.total_fetched if reviews_report else None,
        "reviews_new": reviews_report.total_new if reviews_report else None,
        "brief_path": report.brief_path,
        "email_sent": report.email_sent,
    }
    if social_report is not None:
        run_summary["social_relevant"] = social_report.total_relevant
        run_summary["social_new"] = social_report.total_new
        run_summary["social_dossier_path"] = str(social_dossier_path)
        run_summary["social_dossier_bytes"] = social_dossier_bytes

    storage.save_run(
        run_id=run_id,
        ran_at=ran_at,
        mode=mode,
        summary=run_summary,
    )

    return report


def _build_compact_dossier(report: ResearchRunReport, stude_plans_ref: str) -> dict:
    pricing_items = []
    if report.pricing:
        for t in report.pricing.targets:
            pricing_items.append(
                {
                    "id": t.target_id,
                    "name": t.name,
                    "market": t.market,
                    "url": t.url,
                    "status": t.status,
                    "price_lines": [line[:120] for line in t.price_lines[:6]],
                    "added_lines": [line[:120] for line in t.added_lines[:6]],
                    "removed_lines": [line[:120] for line in t.removed_lines[:6]],
                }
            )

    review_items = []
    if report.reviews:
        for c in report.reviews.competitors:
            review_items.append(
                {
                    "name": c.name,
                    "country": c.country,
                    "market": c.market,
                    "avg_rating": c.avg_rating,
                    "fetched_count": c.fetched_count,
                    "new_count": c.new_count,
                    "negative_count": c.negative_count,
                    "top_themes": c.top_themes[:3],
                    "sample_complaints": [q[:160] for q in c.sample_complaints[:1]],
                }
            )

    theme_items = []
    if report.requests:
        for th in report.requests.themes[:8]:
            theme_items.append(
                {
                    "theme_id": th.theme_id,
                    "label": th.label,
                    "mention_count": th.mention_count,
                    "negative_mentions": th.negative_mentions,
                    "stude_angle": th.stude_angle,
                    "competitors_affected": th.competitors_affected[:6],
                    "sample_quotes": [q[:160] for q in th.sample_quotes[:2]],
                }
            )

    dossier = {
        "ran_at": report.ran_at,
        "mode": report.mode,
        "market": report.market,
        "stude_now_plans_ref": stude_plans_ref,
        "pricing": pricing_items,
        "reviews": review_items,
        "top_themes": theme_items,
    }
    raw = json.dumps(dossier, ensure_ascii=False, separators=(",", ":"))
    if len(raw.encode("utf-8")) > 7800:
        for th in dossier["top_themes"]:
            th["sample_quotes"] = th["sample_quotes"][:1]
        for p in dossier["pricing"]:
            p["price_lines"] = p["price_lines"][:3]
    return dossier


def main(argv: list[str] | None = None) -> int:
    _configure_utf8_stdout()
    args = _parse_args(argv)
    report = run_pipeline(args)

    print(f"[research] run_id={report.run_id} mode={report.mode} market={report.market}")
    if report.pricing:
        statuses = {
            status: sum(1 for t in report.pricing.targets if t.status == status)
            for status in ("baseline", "unchanged", "changed", "blocked", "error")
        }
        print(
            "[pricing] "
            f"total={len(report.pricing.targets)} "
            f"baseline={statuses['baseline']} unchanged={statuses['unchanged']} "
            f"changed={statuses['changed']} blocked={statuses['blocked']} error={statuses['error']}"
        )
    if report.reviews:
        print(
            "[reviews] "
            f"apps={len(report.reviews.competitors)} "
            f"fetched={report.reviews.total_fetched} new={report.reviews.total_new}"
        )
    if report.requests:
        active = sum(1 for t in report.requests.themes if t.mention_count > 0)
        print(
            "[requests] "
            f"active_themes={active} internal_ok={report.requests.internal_snapshot.available}"
        )
    if report.brief_path:
        print(f"[brief] saved={report.brief_path}")
    if report.docs_brief_path:
        print(f"[brief] docs={report.docs_brief_path}")
    dossier_file = DEFAULT_OUTPUT_DIR / "latest-dossier.json"
    if dossier_file.is_file():
        print(f"[dossier] saved={dossier_file} bytes={dossier_file.stat().st_size}")
    if report.gemini_synthesis:
        print("[gemini] synthesis=included")
    if args.send_email:
        print(f"[email] sent={report.email_sent}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
