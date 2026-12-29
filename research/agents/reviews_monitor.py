from __future__ import annotations

import os
import re
import time
from collections import Counter
from datetime import datetime, timezone

os.environ.setdefault("SCRAPLING_INTERNAL_REQUESTS", "0")

from contracts import CompetitorReviewSummary, ReviewItem, ReviewsReport
from storage import ResearchStorage

_BLOCKED_STATUSES = {202, 403, 429, 503}
_WS_RE = re.compile(r"\s+")
_MAX_QUOTE_LEN = 220


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _label(entry: dict, key: str) -> str:
    value = entry.get(key)
    if isinstance(value, dict):
        return str(value.get("label") or "").strip()
    if value is None:
        return ""
    return str(value).strip()


def _truncate(text: str, max_len: int = _MAX_QUOTE_LEN) -> str:
    clean = _WS_RE.sub(" ", text).strip()
    if len(clean) <= max_len:
        return clean
    return clean[: max_len - 1].rstrip() + "…"


def parse_app_store_rss(payload: dict, target: dict) -> list[ReviewItem]:
    raw_entries = (payload.get("feed") or {}).get("entry")
    if not raw_entries:
        return []
    entries = [raw_entries] if isinstance(raw_entries, dict) else list(raw_entries)

    items: list[ReviewItem] = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        review_id = _label(entry, "id")
        rating_raw = _label(entry, "im:rating")
        if not review_id or not rating_raw.isdigit():
            continue
        rating = int(rating_raw)
        if not (1 <= rating <= 5):
            continue
        # Author/username fields are deliberately ignored (zero PII).
        items.append(
            ReviewItem(
                review_id=review_id,
                target_id=target["id"],
                competitor=target["name"],
                country=target["country"],
                rating=rating,
                title=_WS_RE.sub(" ", _label(entry, "title")),
                content=_WS_RE.sub(" ", _label(entry, "content")),
                version=_label(entry, "im:version"),
                updated_at=_label(entry, "updated"),
            )
        )
    return items


def _keyword_matches(text_lower: str, keyword: str) -> bool:
    kw = keyword.casefold().strip()
    if not kw:
        return False
    pattern = rf"\b{re.escape(kw)}\b" if len(kw) <= 3 else rf"\b{re.escape(kw)}"
    return re.search(pattern, text_lower) is not None


def _match_themes_for_text(text: str, themes: list[dict]) -> list[str]:
    lowered = text.casefold()
    matched: list[str] = []
    for theme in themes:
        for kw in theme.get("keywords", []):
            if _keyword_matches(lowered, kw):
                matched.append(theme["id"])
                break
    return matched


def _summarize_target(
    target: dict,
    items: list[ReviewItem],
    new_count: int,
    themes: list[dict],
) -> CompetitorReviewSummary:
    theme_labels = {t["id"]: t["label"] for t in themes}
    if not items:
        return CompetitorReviewSummary(
            target_id=target["id"],
            name=target["name"],
            market=target["market"],
            country=target["country"],
            status="ok",
            fetched_count=0,
            new_count=0,
            avg_rating=0.0,
            negative_count=0,
            note="Nenhuma review retornada pelo feed público.",
        )

    avg_rating = round(sum(i.rating for i in items) / len(items), 2)
    negatives = [i for i in items if i.rating <= 3]
    counts: Counter[str] = Counter()
    for item in negatives:
        combined = f"{item.title} {item.content}"
        for tid in _match_themes_for_text(combined, themes):
            counts[tid] += 1

    top_themes = [theme_labels.get(tid, tid) for tid, _ in counts.most_common(3)]
    sample_complaints = [
        f"[{i.rating}★] {_truncate(i.title + ': ' + i.content if i.title else i.content)}"
        for i in negatives[:3]
    ]

    return CompetitorReviewSummary(
        target_id=target["id"],
        name=target["name"],
        market=target["market"],
        country=target["country"],
        status="ok",
        fetched_count=len(items),
        new_count=new_count,
        avg_rating=avg_rating,
        negative_count=len(negatives),
        top_themes=top_themes,
        sample_complaints=sample_complaints,
    )


def run_reviews_monitor(
    targets: list[dict],
    themes: list[dict],
    storage: ResearchStorage,
    *,
    dry_run_fixtures: dict[str, dict] | None = None,
    delay_seconds: float = 0.35,
) -> ReviewsReport:
    ran_at = _utc_now_iso()
    summaries: list[CompetitorReviewSummary] = []
    all_reviews: list[ReviewItem] = []
    total_fetched = 0
    total_new = 0

    if dry_run_fixtures is not None:
        for target in targets:
            payload = dry_run_fixtures.get(target["id"])
            if payload is None:
                continue
            items = parse_app_store_rss(payload, target)
            new_count = storage.upsert_reviews(items, first_seen_at=ran_at)
            total_fetched += len(items)
            total_new += new_count
            all_reviews.extend(items)
            summaries.append(_summarize_target(target, items, new_count, themes))
    else:
        from scrapling.fetchers import FetcherSession

        with FetcherSession(impersonate="chrome", timeout=15) as session:
            for idx, target in enumerate(targets):
                if idx > 0 and delay_seconds > 0:
                    time.sleep(delay_seconds)
                url = (
                    f"https://itunes.apple.com/{target['country']}/rss/customerreviews/"
                    f"id={target['app_id']}/sortBy=mostRecent/json"
                )
                try:
                    resp = session.get(url, stealthy_headers=True)
                    http_status = int(resp.status)
                    if http_status in _BLOCKED_STATUSES:
                        summaries.append(
                            CompetitorReviewSummary(
                                target_id=target["id"],
                                name=target["name"],
                                market=target["market"],
                                country=target["country"],
                                status="blocked",
                                note=f"HTTP {http_status}; sem bypass.",
                            )
                        )
                        continue
                    if http_status >= 400:
                        summaries.append(
                            CompetitorReviewSummary(
                                target_id=target["id"],
                                name=target["name"],
                                market=target["market"],
                                country=target["country"],
                                status="error",
                                note=f"HTTP {http_status}.",
                            )
                        )
                        continue
                    # Use resp.json() (resp.text is empty on JSON responses in Scrapling 0.5.4).
                    payload = resp.json()
                    items = parse_app_store_rss(payload, target)
                    new_count = storage.upsert_reviews(items, first_seen_at=ran_at)
                    total_fetched += len(items)
                    total_new += new_count
                    all_reviews.extend(items)
                    summaries.append(_summarize_target(target, items, new_count, themes))
                except Exception as exc:
                    summaries.append(
                        CompetitorReviewSummary(
                            target_id=target["id"],
                            name=target["name"],
                            market=target["market"],
                            country=target["country"],
                            status="error",
                            note=f"Erro ao ler RSS: {str(exc)[:160]}",
                        )
                    )

    return ReviewsReport(
        ran_at=ran_at,
        competitors=summaries,
        total_fetched=total_fetched,
        total_new=total_new,
        reviews=all_reviews,
    )
