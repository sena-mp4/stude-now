from __future__ import annotations

import hashlib
import os
import re
import time
from datetime import datetime, timezone

os.environ.setdefault("SCRAPLING_INTERNAL_REQUESTS", "0")

from contracts import PricingReport, PricingSnapshotResult
from storage import ResearchStorage

_PRICE_RE = re.compile(
    r"(?:R\$\s?\d|\$\s?\d|€\s?\d|£\s?\d|\b\d+[.,]\d{2}\b|"
    r"/\s*(?:mo|month|yr|year|m[eê]s|ano|wk|week)\b|"
    r"\b(?:free\s+trial|per\s+month|per\s+year|por\s+m[eê]s|por\s+ano|"
    r"anual|mensal|semestral|plano|planos|pro|plus|starter|unlimited|gratis|gr[aá]tis)\b)",
    re.IGNORECASE,
)
_MD_LINK_RE = re.compile(r"\[([^\]]+)\]\([^)]+\)")
_MD_IMG_RE = re.compile(r"!\[[^\]]*\]\([^)]+\)")
_WS_RE = re.compile(r"\s+")
_BLOCKED_STATUSES = {202, 403, 429, 503}
_BOT_CHALLENGE_HINTS = (
    "verify you are human",
    "checking your browser",
    "cf-turnstile",
    "attention required! | cloudflare",
    "enable javascript and cookies to continue",
)
_MAX_PRICE_LINES = 80


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_line(raw: str) -> str:
    line = _MD_IMG_RE.sub("", raw)
    line = _MD_LINK_RE.sub(r"\1", line)
    line = line.strip(" \t\r\n|*_`>#")
    line = _WS_RE.sub(" ", line)
    return line


def extract_price_lines(markdown: str) -> list[str]:
    seen: set[str] = set()
    lines: list[str] = []
    for raw in markdown.splitlines():
        line = _normalize_line(raw)
        if len(line) < 3 or len(line) > 180:
            continue
        if not _PRICE_RE.search(line):
            continue
        key = line.casefold()
        if key in seen:
            continue
        seen.add(key)
        lines.append(line)
        if len(lines) >= _MAX_PRICE_LINES:
            break
    return lines


def diff_price_lines(prev_lines: list[str], curr_lines: list[str]) -> tuple[list[str], list[str]]:
    prev_keys = {line.casefold(): line for line in prev_lines}
    curr_keys = {line.casefold(): line for line in curr_lines}
    added = [line for key, line in curr_keys.items() if key not in prev_keys]
    removed = [line for key, line in prev_keys.items() if key not in curr_keys]
    return added, removed


def _hash_lines(lines: list[str]) -> str:
    payload = "\n".join(line.casefold() for line in lines).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def _is_bot_interstitial(markdown: str) -> bool:
    sample = markdown[:2000].casefold()
    return any(hint in sample for hint in _BOT_CHALLENGE_HINTS)


def run_pricing_monitor(
    targets: list[dict],
    storage: ResearchStorage,
    *,
    run_id: str,
    dry_run_fixtures: dict[str, str] | None = None,
    delay_seconds: float = 0.5,
) -> PricingReport:
    ran_at = _utc_now_iso()
    results: list[PricingSnapshotResult] = []
    changed_count = 0
    blocked_count = 0
    error_count = 0

    def process_target(target: dict, markdown: str, http_status: int | None) -> PricingSnapshotResult:
        nonlocal changed_count, blocked_count
        target_id = target["id"]
        name = target["name"]
        market = target["market"]
        url = target["url"]

        if http_status in _BLOCKED_STATUSES or _is_bot_interstitial(markdown):
            blocked_count += 1
            return PricingSnapshotResult(
                target_id=target_id,
                name=name,
                market=market,
                url=url,
                status="blocked",
                http_status=http_status,
                note=f"Bloqueado ou verificação anti-bot (HTTP {http_status}); sem bypass.",
            )

        price_lines = extract_price_lines(markdown)
        content_hash = _hash_lines(price_lines)
        prev = storage.get_latest_pricing_snapshot(target_id)

        if prev is None:
            status = "baseline"
            added: list[str] = []
            removed: list[str] = []
            note = f"Baseline salvo ({len(price_lines)} linhas de preço/plano)."
        elif prev["content_hash"] == content_hash:
            status = "unchanged"
            added = []
            removed = []
            note = "Sem alterações detectadas."
        else:
            added, removed = diff_price_lines(prev["price_lines"], price_lines)
            if not added and not removed:
                status = "unchanged"
                note = "Sem alterações detectadas."
            else:
                status = "changed"
                changed_count += 1
                note = f"+{len(added)} / -{len(removed)} linhas alteradas."

        storage.save_pricing_snapshot(
            run_id=run_id,
            target_id=target_id,
            status=status,
            content_hash=content_hash,
            price_lines=price_lines,
            markdown_excerpt=markdown[:4000],
            fetched_at=ran_at,
        )

        return PricingSnapshotResult(
            target_id=target_id,
            name=name,
            market=market,
            url=url,
            status=status,
            http_status=http_status,
            content_hash=content_hash,
            price_lines=price_lines,
            added_lines=added,
            removed_lines=removed,
            note=note,
        )

    if dry_run_fixtures is not None:
        for target in targets:
            markdown = dry_run_fixtures.get(target["id"])
            if markdown is None:
                continue
            results.append(process_target(target, markdown, 200))
    else:
        from scrapling.fetchers import FetcherSession

        with FetcherSession(impersonate="chrome", timeout=15) as session:
            for idx, target in enumerate(targets):
                if idx > 0 and delay_seconds > 0:
                    time.sleep(delay_seconds)
                try:
                    resp = session.get(target["url"], stealthy_headers=True)
                    http_status = int(resp.status)
                    if http_status in _BLOCKED_STATUSES:
                        results.append(process_target(target, "", http_status))
                        continue
                    if http_status >= 400:
                        error_count += 1
                        results.append(
                            PricingSnapshotResult(
                                target_id=target["id"],
                                name=target["name"],
                                market=target["market"],
                                url=target["url"],
                                status="error",
                                http_status=http_status,
                                note=f"HTTP {http_status}.",
                            )
                        )
                        continue
                    markdown = resp.markdown(main_content_only=True) or ""
                    results.append(process_target(target, markdown, http_status))
                except Exception as exc:
                    error_count += 1
                    results.append(
                        PricingSnapshotResult(
                            target_id=target["id"],
                            name=target["name"],
                            market=target["market"],
                            url=target["url"],
                            status="error",
                            http_status=None,
                            note=f"Erro de rede: {str(exc)[:160]}",
                        )
                    )

    return PricingReport(
        ran_at=ran_at,
        targets=results,
        changed_count=changed_count,
        blocked_count=blocked_count,
        error_count=error_count,
    )
