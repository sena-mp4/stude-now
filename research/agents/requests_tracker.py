from __future__ import annotations

import re
import urllib.error
import urllib.request
from datetime import datetime, timezone

from agents.reviews_monitor import _keyword_matches
from contracts import InternalProductSnapshot, RequestsReport, ReviewsReport, ThemeSignal

_CONTENT_RANGE_RE = re.compile(r"/(\d+)$")
_WS_RE = re.compile(r"\s+")
_WISH_PAIN_RE = re.compile(
    r"\b(?:wish|missing|please add|need|needs|should|too expensive|paywall|hate|broken|annoying|"
    r"queria|falta|faltando|poderia ter|muito caro|caro demais|precisa|trava|não funciona|nao funciona|odeio)\b",
    re.IGNORECASE,
)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _truncate(text: str, max_len: int = 200) -> str:
    clean = _WS_RE.sub(" ", text).strip()
    if len(clean) <= max_len:
        return clean
    return clean[: max_len - 1].rstrip() + "…"


def _parse_exact_count(content_range: str | None) -> int:
    if not content_range:
        return 0
    match = _CONTENT_RANGE_RE.search(content_range)
    return int(match.group(1)) if match else 0


def _head_count(supabase_url: str, service_key: str, query_path: str) -> int:
    url = f"{supabase_url}/rest/v1/{query_path}"
    req = urllib.request.Request(
        url,
        method="HEAD",
        headers={
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Prefer": "count=exact",
        },
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return _parse_exact_count(resp.headers.get("content-range"))


def fetch_internal_snapshot(env_vars: dict[str, str], *, dry_run: bool) -> InternalProductSnapshot:
    if dry_run:
        return InternalProductSnapshot(
            available=False,
            note="Pulado em modo --dry-run (sem chamadas externas).",
        )
    supabase_url = (env_vars.get("NEXT_PUBLIC_SUPABASE_URL") or "").strip().rstrip("/")
    service_key = (env_vars.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not supabase_url or not service_key:
        return InternalProductSnapshot(
            available=False,
            note="Contadores internos pulados (SUPABASE_SERVICE_ROLE_KEY ausente).",
        )

    try:
        profiles_total = _head_count(supabase_url, service_key, "profiles?select=id")
        classes_total = _head_count(supabase_url, service_key, "classes?select=id")
        questions_total = _head_count(supabase_url, service_key, "questions?select=id")
        paid_events_total = _head_count(
            supabase_url,
            service_key,
            "payment_events?status=eq.paid&select=id",
        )
        materials_by_kind: dict[str, int] = {}
        for kind in ("nota", "pdf", "foto", "audio"):
            materials_by_kind[kind] = _head_count(
                supabase_url,
                service_key,
                f"materials?kind=eq.{kind}&select=id",
            )
        return InternalProductSnapshot(
            available=True,
            note="Agregados somente-leitura via HEAD count=exact (zero PII).",
            profiles_total=profiles_total,
            classes_total=classes_total,
            questions_total=questions_total,
            materials_by_kind=materials_by_kind,
            paid_events_total=paid_events_total,
        )
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        return InternalProductSnapshot(
            available=False,
            note=f"Não foi possível consultar agregados internos: {str(exc)[:120]}",
        )


def run_requests_tracker(
    reviews_report: ReviewsReport | None,
    themes: list[dict],
    env_vars: dict[str, str],
    *,
    dry_run: bool = False,
) -> RequestsReport:
    ran_at = _utc_now_iso()
    theme_signals: list[ThemeSignal] = []

    reviews = reviews_report.reviews if reviews_report else []
    for theme in themes:
        keywords = theme.get("keywords", [])
        mention_count = 0
        negative_mentions = 0
        affected: set[str] = set()
        quotes: list[str] = []

        for review in reviews:
            combined = f"{review.title} {review.content}".strip()
            lowered = combined.casefold()
            if not any(_keyword_matches(lowered, kw) for kw in keywords):
                continue

            is_negative = review.rating <= 3
            is_wish_or_pain = bool(_WISH_PAIN_RE.search(combined))
            if not is_negative and not is_wish_or_pain:
                continue

            mention_count += 1
            if is_negative:
                negative_mentions += 1
            affected.add(review.competitor)
            if len(quotes) < 3 and combined:
                prefix = f"[{review.competitor} · {review.rating}★] "
                quotes.append(prefix + _truncate(combined, 180))

        theme_signals.append(
            ThemeSignal(
                theme_id=theme["id"],
                label=theme["label"],
                stude_angle=theme["stude_angle"],
                mention_count=mention_count,
                negative_mentions=negative_mentions,
                competitors_affected=sorted(affected),
                sample_quotes=quotes,
            )
        )

    theme_signals.sort(
        key=lambda t: (t.negative_mentions, t.mention_count, t.label),
        reverse=True,
    )
    internal_snapshot = fetch_internal_snapshot(env_vars, dry_run=dry_run)

    return RequestsReport(
        ran_at=ran_at,
        themes=theme_signals,
        internal_snapshot=internal_snapshot,
    )
