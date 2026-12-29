from __future__ import annotations

import hashlib
import html
import json
import os
import re
import sqlite3
import sys
import time
import urllib.parse
import xml.etree.ElementTree as ET
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, Literal

# Enforce public-IP-only Scrapling requests before any Scrapling import.
os.environ.setdefault("SCRAPLING_INTERNAL_REQUESTS", "0")

from pydantic import BaseModel, Field

RESEARCH_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SOCIAL_TARGETS_PATH = RESEARCH_DIR / "social_targets.json"
DEFAULT_SOCIAL_DOSSIER_PATH = RESEARCH_DIR / "output" / "social-dossier.json"
DEFAULT_SOCIAL_DB_PATH = RESEARCH_DIR / "output" / "research.db"
MAX_DOSSIER_BYTES_HARD = 8192

_BLOCKED_STATUSES = {202, 403, 429, 503}
_BOT_CHALLENGE_HINTS = (
    "verify you are human",
    "checking your browser",
    "cf-turnstile",
    "attention required! | cloudflare",
    "enable javascript and cookies to continue",
    "just a moment...",
    "recaptcha",
    "hcaptcha",
)

_WS_RE = re.compile(r"\s+")
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_HANDLE_RE = re.compile(r"(?<![\w/])@[A-Za-z0-9_]{2,30}\b")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?\d[\d\s().-]{7,}\d)(?!\d)")
_QUERY_TOKEN_RE = re.compile(r"([?&](?:token|key|api_key|sig|signature|auth|session)=)[^&#]+", re.I)

PlatformType = Literal["x", "hn", "reddit", "producthunt", "discourse", "devto", "appstore"]
SourceStatus = Literal["ok", "blocked", "unavailable", "error"]
SignalType = Literal["buying_signal", "competitor_pain", "viral_angle", "sales_opportunity"]
SignalTier = Literal["HOT", "WARM", "COLD"]


class SocialSignal(BaseModel):
    """Anonymized, public, scored social/market signal (zero PII)."""

    signal_id: str
    platform: PlatformType
    source_id: str
    market: str = "global"
    signal_type: SignalType
    score: int = Field(ge=0, le=100)
    tier: SignalTier
    base_score: int = Field(ge=0, le=100)
    recency_factor: float = Field(ge=0.0, le=1.0)
    age_days: int | None = None
    published_at: str = ""
    title: str = ""
    snippet: str = ""
    url: str = ""
    competitors: list[str] = Field(default_factory=list)
    themes: list[str] = Field(default_factory=list)
    stude_angle: str = ""
    engagement: dict[str, int] = Field(default_factory=dict)
    is_new: bool = True


class SocialSourceStatus(BaseModel):
    source_id: str
    name: str
    platform: PlatformType
    market: str = "global"
    status: SourceStatus
    http_status: int | None = None
    fetched_count: int = 0
    relevant_count: int = 0
    new_count: int = 0
    note: str = ""


class BrandProfileSnapshot(BaseModel):
    """Public corporate/brand X profile telemetry (zero personal PII)."""

    handle: str
    name: str
    market: str = "global"
    followers: int = 0
    following: int = 0
    tweets: int = 0
    likes: int = 0
    bio: str = ""


class SocialMonitorReport(BaseModel):
    schema_version: str = "1.0"
    ran_at: str
    mode: Literal["live", "dry-run"]
    market: str = "all"
    cost_brl: float = 0.0
    zero_pii: bool = True
    sources: list[SocialSourceStatus] = Field(default_factory=list)
    signals: list[SocialSignal] = Field(default_factory=list)
    x_profiles: list[BrandProfileSnapshot] = Field(default_factory=list)
    total_fetched: int = 0
    total_relevant: int = 0
    total_new: int = 0
    cold_dropped: int = 0


class RawSocialItem(BaseModel):
    """Intermediate normalized record before scoring & dedup."""

    raw_id: str
    platform: PlatformType
    source_id: str
    market: str = "global"
    published_at: str = ""
    title: str = ""
    body: str = ""
    url: str = ""
    engagement: dict[str, int] = Field(default_factory=dict)
    rating: int | None = None


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _strip_html(text: str) -> str:
    if not text:
        return ""
    unescaped = html.unescape(text)
    cleaned = _HTML_TAG_RE.sub(" ", unescaped)
    return _WS_RE.sub(" ", cleaned).strip()


def scrub_pii(text: str) -> str:
    """Remove emails, personal @handles, phones, and URL query tokens."""
    if not text:
        return ""
    cleaned = _strip_html(text)
    cleaned = _EMAIL_RE.sub("[redacted-email]", cleaned)
    cleaned = _QUERY_TOKEN_RE.sub(r"\1[redacted]", cleaned)
    cleaned = _HANDLE_RE.sub("[user]", cleaned)
    cleaned = _PHONE_RE.sub("[redacted-phone]", cleaned)
    return _WS_RE.sub(" ", cleaned).strip()


def sanitize_url(url: str, *, platform: PlatformType) -> str:
    """Return a clean public URL without tracking queries or personal profile slugs."""
    if not url:
        return ""
    raw = url.strip()
    if not raw.startswith(("http://", "https://")):
        return ""
    # Avoid leaking personal usernames in dev.to article URLs.
    if platform == "devto":
        parsed = urllib.parse.urlsplit(raw)
        if "dev.to" in parsed.netloc.lower():
            return "https://dev.to/t/edtech"
    parsed = urllib.parse.urlsplit(raw)
    clean_query = _QUERY_TOKEN_RE.sub(r"\1redacted", parsed.query)
    # Strip UTM tracking params to keep dossier compact and clean.
    if clean_query:
        pairs = urllib.parse.parse_qsl(clean_query, keep_blank_values=False)
        pairs = [(k, v) for k, v in pairs if not k.lower().startswith("utm_")]
        clean_query = urllib.parse.urlencode(pairs)
    return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, parsed.path, clean_query, ""))


def _truncate(text: str, max_len: int = 200) -> str:
    clean = _WS_RE.sub(" ", text).strip()
    if len(clean) <= max_len:
        return clean
    return clean[: max_len - 1].rstrip() + "…"


def _is_bot_interstitial(body: bytes | str) -> bool:
    sample = body[:2500].decode("utf-8", errors="ignore") if isinstance(body, bytes) else body[:2500]
    lowered = sample.casefold()
    return any(hint in lowered for hint in _BOT_CHALLENGE_HINTS)


def _keyword_matches(text_lower: str, keyword: str) -> bool:
    kw = keyword.casefold().strip()
    if not kw:
        return False
    if len(kw) <= 3:
        return re.search(rf"\b{re.escape(kw)}\b", text_lower) is not None
    if " " in kw or "-" in kw or "." in kw:
        return kw in text_lower
    return re.search(rf"\b{re.escape(kw)}", text_lower) is not None


def _parse_iso_dt(raw: str) -> datetime | None:
    if not raw:
        return None
    s = raw.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        return None


def compute_age_and_recency(published_at: str, now: datetime) -> tuple[int | None, float]:
    dt = _parse_iso_dt(published_at)
    if dt is None:
        return None, 0.6
    delta_days = max(0, int((now - dt).total_seconds() // 86400))
    if delta_days <= 2:
        return delta_days, 1.0
    if delta_days <= 7:
        return delta_days, 0.85
    if delta_days <= 30:
        return delta_days, 0.6
    return delta_days, 0.3


def _make_signal_id(platform: str, raw_id: str) -> str:
    digest = hashlib.sha256(f"{platform}:{raw_id}".encode("utf-8")).hexdigest()[:12]
    return f"{platform}-{digest}"


def is_relevant(text: str, relevance_terms: list[str]) -> bool:
    lowered = text.casefold()
    return any(_keyword_matches(lowered, term) for term in relevance_terms)


def match_competitors(text: str, competitors: list[dict]) -> list[str]:
    lowered = text.casefold()
    matched: list[str] = []
    for comp in competitors:
        for pat in comp.get("patterns", []):
            if _keyword_matches(lowered, pat):
                matched.append(comp["name"])
                break
    return matched


def match_themes(text: str, theme_rules: list[dict]) -> tuple[list[str], str]:
    lowered = text.casefold()
    ids: list[str] = []
    best_angle = ""
    for rule in theme_rules:
        if any(_keyword_matches(lowered, kw) for kw in rule.get("keywords", [])):
            ids.append(rule["id"])
            if not best_angle:
                best_angle = str(rule.get("stude_angle") or "")
    return ids, best_angle


def score_raw_item(
    item: RawSocialItem,
    config: dict,
    *,
    now: datetime | None = None,
) -> SocialSignal | None:
    """Apply binary fit gate + 0-100 scoring formula x recency multiplier."""
    ref_now = now or _utc_now()
    clean_title = scrub_pii(item.title)
    clean_body = scrub_pii(item.body)
    combined = f"{clean_title} {clean_body}".strip()
    if not combined:
        return None

    # Binary fit gate: must match ICP/domain relevance terms (except App Store competitors).
    if item.platform != "appstore" and not is_relevant(combined, config.get("relevance_terms", [])):
        return None

    lowered = combined.casefold()
    competitors = match_competitors(combined, config.get("competitors", []))
    themes, best_angle = match_themes(combined, config.get("theme_rules", []))

    intent_hits = sum(1 for kw in config.get("intent_keywords", []) if _keyword_matches(lowered, kw))
    pain_hits = sum(1 for kw in config.get("pain_keywords", []) if _keyword_matches(lowered, kw))
    timing_hits = sum(1 for kw in config.get("timing_keywords", []) if _keyword_matches(lowered, kw))

    # App Store 1-3 star reviews represent direct competitor pain.
    is_neg_review = item.platform == "appstore" and item.rating is not None and item.rating <= 3

    # Direct Intent (0-40)
    direct_intent = min(40, intent_hits * 20)
    if is_neg_review:
        if item.rating == 1 and pain_hits > 0:
            direct_intent = max(direct_intent, 36)
        elif item.rating == 1:
            direct_intent = max(direct_intent, 26)
        elif pain_hits > 0:
            direct_intent = max(direct_intent, 30)
        else:
            direct_intent = max(direct_intent, 20)
    if "show hn" in lowered and ("alternative" in lowered or "quizlet" in lowered or "anki" in lowered):
        direct_intent = max(direct_intent, 30)
    if item.platform == "producthunt":
        direct_intent = max(direct_intent, 14)

    # Competitor Pain (0-25)
    comp_pain = 0
    if competitors and (pain_hits > 0 or is_neg_review):
        comp_pain = min(25, 15 + pain_hits * 5 + (6 if is_neg_review else 0))
    elif pain_hits >= 2:
        comp_pain = min(18, pain_hits * 6)
    elif is_neg_review:
        comp_pain = 18

    # Timing / Trigger (0-20)
    timing = min(20, timing_hits * 10)
    if item.platform == "producthunt":
        timing = max(timing, 16)
    elif is_neg_review and item.rating is not None and item.rating <= 2:
        timing = max(timing, 10)

    # Organic Momentum (0-15)
    eng = item.engagement
    momentum_raw = (
        eng.get("points", 0) * 0.4
        + eng.get("likes", 0) * 0.5
        + eng.get("upvotes", 0) * 0.5
        + eng.get("comments", 0) * 1.2
        + eng.get("replies", 0) * 1.2
        + eng.get("posts_count", 0) * 0.25
        + eng.get("views", 0) * 0.005
    )
    momentum = min(15, int(round(momentum_raw)))
    if item.platform == "producthunt" and momentum < 8:
        momentum = 8
    elif is_neg_review:
        momentum = max(momentum, 12 if item.rating == 1 else 9 if item.rating == 2 else 6)

    base_score = min(100, direct_intent + comp_pain + timing + momentum)
    age_days, recency_factor = compute_age_and_recency(item.published_at, ref_now)
    final_score = min(100, int(round(base_score * recency_factor)))

    if final_score >= 75:
        tier: SignalTier = "HOT"
    elif final_score >= 45:
        tier = "WARM"
    else:
        tier = "COLD"

    # Classify concrete intelligence bucket.
    if direct_intent >= 24 and (competitors or "alternative" in lowered or "alternativa" in lowered):
        signal_type: SignalType = "buying_signal"
    elif item.platform == "producthunt" or (momentum >= 10 and "show hn" in lowered):
        signal_type = "viral_angle"
    elif competitors and (pain_hits > 0 or is_neg_review):
        signal_type = "competitor_pain" if momentum < 8 else "sales_opportunity"
    elif intent_hits > 0:
        signal_type = "sales_opportunity"
    else:
        signal_type = "viral_angle"

    if not best_angle:
        best_angle = (
            "Trial reverso 17d sem cartão + questões com trecho literal da fonte."
            if competitors
            else "Monitorar formato/posicionamento e validar ângulo de retenção FSRS."
        )

    return SocialSignal(
        signal_id=_make_signal_id(item.platform, item.raw_id),
        platform=item.platform,
        source_id=item.source_id,
        market=item.market,
        signal_type=signal_type,
        score=final_score,
        tier=tier,
        base_score=base_score,
        recency_factor=recency_factor,
        age_days=age_days,
        published_at=item.published_at,
        title=_truncate(clean_title, 120),
        snippet=_truncate(clean_body or clean_title, 200),
        url=sanitize_url(item.url, platform=item.platform),
        competitors=competitors[:4],
        themes=themes[:3],
        stude_angle=_truncate(best_angle, 140),
        engagement={k: int(v) for k, v in eng.items() if isinstance(v, (int, float)) and v > 0},
    )


# ---------------------------------------------------------------------------
# Pure Parsers (unit-testable, zero PII extraction)
# ---------------------------------------------------------------------------


def parse_fxtwitter_profile(payload: dict, market: str = "global") -> BrandProfileSnapshot | None:
    """Parse corporate brand profile metrics from api.fxtwitter.com/<handle>."""
    user = payload.get("user")
    if not isinstance(user, dict):
        return None
    handle = str(user.get("screen_name") or "").strip().lstrip("@")
    name = str(user.get("name") or handle).strip()
    if not handle:
        return None
    return BrandProfileSnapshot(
        handle=handle[:40],
        name=name[:60],
        market=market,
        followers=int(user.get("followers") or 0),
        following=int(user.get("following") or 0),
        tweets=int(user.get("tweets") or 0),
        likes=int(user.get("likes") or 0),
        bio=_truncate(scrub_pii(str(user.get("description") or "")), 120),
    )


def parse_fxtwitter_payload(payload: dict, source_id: str, market: str = "global") -> list[RawSocialItem]:
    """Parse api.fxtwitter.com status or profile payload, dropping author PII."""
    items: list[RawSocialItem] = []
    tweet = payload.get("tweet")
    if isinstance(tweet, dict):
        tid = str(tweet.get("id") or "")
        text = str(tweet.get("text") or "")
        if tid and text:
            items.append(
                RawSocialItem(
                    raw_id=tid,
                    platform="x",
                    source_id=source_id,
                    market=market,
                    published_at=str(tweet.get("created_at") or ""),
                    title="",
                    body=text,
                    url=f"https://x.com/i/web/status/{tid}",
                    engagement={
                        "likes": int(tweet.get("likes") or 0),
                        "replies": int(tweet.get("replies") or 0),
                        "views": int(tweet.get("views") or 0),
                    },
                )
            )
    tweets = payload.get("tweets")
    if isinstance(tweets, list):
        for tw in tweets:
            if not isinstance(tw, dict):
                continue
            tid = str(tw.get("id") or "")
            text = str(tw.get("text") or "")
            if not tid or not text:
                continue
            items.append(
                RawSocialItem(
                    raw_id=tid,
                    platform="x",
                    source_id=source_id,
                    market=market,
                    published_at=str(tw.get("created_at") or ""),
                    title="",
                    body=text,
                    url=f"https://x.com/i/web/status/{tid}",
                    engagement={
                        "likes": int(tw.get("likes") or 0),
                        "replies": int(tw.get("replies") or 0),
                        "views": int(tw.get("views") or 0),
                    },
                )
            )
    return items


def parse_hn_algolia_payload(payload: dict, source_id: str, market: str = "global") -> list[RawSocialItem]:
    """Parse hn.algolia.com API JSON, intentionally ignoring author & author_* tags."""
    items: list[RawSocialItem] = []
    for hit in payload.get("hits") or []:
        if not isinstance(hit, dict):
            continue
        oid = str(hit.get("objectID") or "")
        if not oid:
            continue
        title = str(hit.get("title") or hit.get("story_title") or "")
        body = str(hit.get("comment_text") or hit.get("story_text") or "")
        if not title and not body:
            continue
        hn_url = f"https://news.ycombinator.com/item?id={oid}"
        items.append(
            RawSocialItem(
                raw_id=oid,
                platform="hn",
                source_id=source_id,
                market=market,
                published_at=str(hit.get("created_at") or ""),
                title=title,
                body=body,
                url=hn_url,
                engagement={
                    "points": int(hit.get("points") or 0),
                    "comments": int(hit.get("num_comments") or 0),
                },
            )
        )
    return items


def parse_reddit_json_payload(payload: dict, source_id: str, market: str = "global") -> list[RawSocialItem]:
    """Parse public Reddit subreddit JSON, dropping author/username fields."""
    children = ((payload.get("data") or {}).get("children")) or []
    items: list[RawSocialItem] = []
    for child in children:
        data = child.get("data") if isinstance(child, dict) else None
        if not isinstance(data, dict):
            continue
        rid = str(data.get("id") or "")
        title = str(data.get("title") or "")
        selftext = str(data.get("selftext") or "")
        if not rid or (not title and not selftext):
            continue
        created_utc = data.get("created_utc")
        published_at = ""
        if isinstance(created_utc, (int, float)):
            published_at = datetime.fromtimestamp(created_utc, tz=timezone.utc).isoformat()
        permalink = str(data.get("permalink") or "")
        url = f"https://www.reddit.com{permalink}" if permalink.startswith("/") else ""
        items.append(
            RawSocialItem(
                raw_id=rid,
                platform="reddit",
                source_id=source_id,
                market=market,
                published_at=published_at,
                title=title,
                body=selftext,
                url=url,
                engagement={
                    "upvotes": int(data.get("ups") or data.get("score") or 0),
                    "comments": int(data.get("num_comments") or 0),
                },
            )
        )
    return items


def parse_producthunt_atom(xml_bytes: bytes | str, source_id: str, market: str = "global") -> list[RawSocialItem]:
    """Parse Product Hunt Atom XML feed, ignoring <author> tags."""
    raw = xml_bytes.encode("utf-8") if isinstance(xml_bytes, str) else xml_bytes
    if not raw.strip():
        return []
    root = ET.fromstring(raw)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    items: list[RawSocialItem] = []
    for entry in root.findall("a:entry", ns):
        eid = (entry.findtext("a:id", "", ns) or "").strip()
        title = (entry.findtext("a:title", "", ns) or "").strip()
        published = (entry.findtext("a:published", "", ns) or entry.findtext("a:updated", "", ns) or "").strip()
        content = entry.findtext("a:content", "", ns) or ""
        link_el = entry.find("a:link", ns)
        link = link_el.attrib.get("href", "").strip() if link_el is not None else ""
        if not eid or not title:
            continue
        # Strip trailing "Discussion | Link" boilerplate from PH Atom HTML.
        body = _strip_html(content)
        body = re.sub(r"\bDiscussion\s*\|\s*Link\s*$", "", body, flags=re.I).strip()
        items.append(
            RawSocialItem(
                raw_id=eid,
                platform="producthunt",
                source_id=source_id,
                market=market,
                published_at=published,
                title=title,
                body=body,
                url=link,
                engagement={},
            )
        )
    return items


def parse_discourse_search_payload(
    payload: dict,
    *,
    base_url: str,
    source_id: str,
    market: str = "global",
) -> list[RawSocialItem]:
    """Parse Discourse /search.json payload, dropping users/username/name/avatar fields."""
    topics_by_id: dict[int, dict] = {}
    for t in payload.get("topics") or []:
        if isinstance(t, dict) and isinstance(t.get("id"), int):
            topics_by_id[t["id"]] = t

    items: list[RawSocialItem] = []
    seen_topics: set[int] = set()
    clean_base = base_url.rstrip("/")

    for post in payload.get("posts") or []:
        if not isinstance(post, dict):
            continue
        topic_id = post.get("topic_id")
        topic = topics_by_id.get(topic_id, {}) if isinstance(topic_id, int) else {}
        if isinstance(topic_id, int):
            seen_topics.add(topic_id)
        pid = str(post.get("id") or topic_id or "")
        blurb = str(post.get("blurb") or "")
        title = str(topic.get("title") or "")
        if not pid or (not title and not blurb):
            continue
        slug = str(topic.get("slug") or "")
        url = f"{clean_base}/t/{slug}/{topic_id}" if slug and topic_id else clean_base
        items.append(
            RawSocialItem(
                raw_id=f"{topic_id}:{pid}",
                platform="discourse",
                source_id=source_id,
                market=market,
                published_at=str(post.get("created_at") or topic.get("last_posted_at") or ""),
                title=title,
                body=blurb,
                url=url,
                engagement={
                    "likes": int(post.get("like_count") or topic.get("like_count") or 0),
                    "posts_count": int(topic.get("posts_count") or 0),
                    "views": int(topic.get("views") or 0),
                },
            )
        )

    for tid, topic in topics_by_id.items():
        if tid in seen_topics:
            continue
        title = str(topic.get("title") or "")
        if not title:
            continue
        slug = str(topic.get("slug") or "")
        url = f"{clean_base}/t/{slug}/{tid}" if slug else clean_base
        items.append(
            RawSocialItem(
                raw_id=f"topic:{tid}",
                platform="discourse",
                source_id=source_id,
                market=market,
                published_at=str(topic.get("last_posted_at") or topic.get("created_at") or ""),
                title=title,
                body=title,
                url=url,
                engagement={
                    "likes": int(topic.get("like_count") or 0),
                    "posts_count": int(topic.get("posts_count") or 0),
                    "views": int(topic.get("views") or 0),
                },
            )
        )
    return items


def parse_devto_payload(payload: list, source_id: str, market: str = "global") -> list[RawSocialItem]:
    """Parse public DEV.to articles list, dropping user/author objects."""
    items: list[RawSocialItem] = []
    for art in payload:
        if not isinstance(art, dict):
            continue
        aid = str(art.get("id") or "")
        title = str(art.get("title") or "")
        desc = str(art.get("description") or "")
        if not aid or not title:
            continue
        items.append(
            RawSocialItem(
                raw_id=aid,
                platform="devto",
                source_id=source_id,
                market=market,
                published_at=str(art.get("published_at") or ""),
                title=title,
                body=desc,
                url=str(art.get("url") or "https://dev.to/t/edtech"),
                engagement={
                    "likes": int(art.get("public_reactions_count") or 0),
                    "comments": int(art.get("comments_count") or 0),
                },
            )
        )
    return items


def parse_appstore_social_payload(payload: dict, target: dict) -> list[RawSocialItem]:
    """Parse App Store RSS JSON reviews into RawSocialItem, dropping author PII."""
    raw_entries = (payload.get("feed") or {}).get("entry")
    if not raw_entries:
        return []
    entries = [raw_entries] if isinstance(raw_entries, dict) else list(raw_entries)

    def _lbl(entry: dict, key: str) -> str:
        val = entry.get(key)
        return str(val.get("label") or "").strip() if isinstance(val, dict) else (str(val).strip() if val else "")

    items: list[RawSocialItem] = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        rid = _lbl(entry, "id")
        rating_raw = _lbl(entry, "im:rating")
        if not rid or not rating_raw.isdigit():
            continue
        rating = int(rating_raw)
        if not (1 <= rating <= 5):
            continue
        title = _lbl(entry, "title")
        content = _lbl(entry, "content")
        comp_name = target["name"]
        # Prefix competitor name so competitor pain matcher always binds cleanly.
        full_title = f"{comp_name} ({rating}★): {title}" if title else f"{comp_name} ({rating}★)"
        items.append(
            RawSocialItem(
                raw_id=f"{target['id']}:{rid}",
                platform="appstore",
                source_id=target["id"],
                market=target.get("market", "global"),
                published_at=_lbl(entry, "updated"),
                title=full_title,
                body=content,
                url=f"https://apps.apple.com/{target['country']}/app/id{target['app_id']}",
                engagement={},
                rating=rating,
            )
        )
    return items


# ---------------------------------------------------------------------------
# SQLite dedup storage (always closes connections cleanly on Windows)
# ---------------------------------------------------------------------------


class SocialDedupStore:
    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path)
        try:
            with conn:
                yield conn
        finally:
            conn.close()

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS social_signals_seen (
                    signal_id TEXT PRIMARY KEY,
                    platform TEXT NOT NULL,
                    source_id TEXT NOT NULL,
                    signal_type TEXT NOT NULL,
                    score INTEGER NOT NULL,
                    tier TEXT NOT NULL,
                    first_seen_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_social_seen_platform
                    ON social_signals_seen (platform);
                """
            )

    def mark_and_count_new(self, signals: list[SocialSignal], seen_at: str) -> int:
        if not signals:
            return 0
        new_count = 0
        with self._connect() as conn:
            for sig in signals:
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO social_signals_seen
                        (signal_id, platform, source_id, signal_type, score, tier, first_seen_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        sig.signal_id,
                        sig.platform,
                        sig.source_id,
                        sig.signal_type,
                        sig.score,
                        sig.tier,
                        seen_at,
                    ),
                )
                inserted = bool(cur.rowcount and cur.rowcount > 0)
                sig.is_new = inserted
                if inserted:
                    new_count += 1
        return new_count


# ---------------------------------------------------------------------------
# Dossier builder (mathematically guaranteed <= 8 KB UTF-8)
# ---------------------------------------------------------------------------


def _compact_signal_dict(sig: SocialSignal, *, snippet_len: int = 160, include_url: bool = True) -> dict:
    item: dict = {
        "id": sig.signal_id,
        "platform": sig.platform,
        "type": sig.signal_type,
        "score": sig.score,
        "tier": sig.tier,
        "market": sig.market,
        "age_d": sig.age_days,
        "title": _truncate(sig.title, 90),
        "snippet": _truncate(sig.snippet, snippet_len),
        "competitors": sig.competitors[:3],
        "themes": sig.themes[:2],
        "angle": _truncate(sig.stude_angle, 110),
    }
    if include_url and sig.url:
        item["url"] = sig.url
    if sig.engagement:
        item["eng"] = sig.engagement
    return item


def build_social_dossier(
    report: SocialMonitorReport,
    *,
    max_bytes: int = 7800,
) -> dict:
    ranked = [s for s in report.signals if s.tier in ("HOT", "WARM")]
    ranked.sort(key=lambda s: (s.score, s.engagement.get("comments", 0) + s.engagement.get("points", 0)), reverse=True)

    degraded = [
        {"id": src.source_id, "platform": src.platform, "status": src.status, "note": _truncate(src.note, 80)}
        for src in report.sources
        if src.status != "ok"
    ]

    hot_count = sum(1 for s in ranked if s.tier == "HOT")
    warm_count = sum(1 for s in ranked if s.tier == "WARM")

    selected = ranked[:18]

    def _bucket_refs(kind: SignalType, limit: int = 4) -> list[dict]:
        return [
            {
                "id": s.signal_id,
                "score": s.score,
                "platform": s.platform,
                "summary": _truncate(s.title or s.snippet, 85),
                "angle": _truncate(s.stude_angle, 85),
            }
            for s in ranked
            if s.signal_type == kind
        ][:limit]

    dossier = {
        "schema_version": report.schema_version,
        "ran_at": report.ran_at,
        "mode": report.mode,
        "market": report.market,
        "cost_brl": 0.0,
        "zero_pii": True,
        "counts": {
            "fetched": report.total_fetched,
            "relevant": report.total_relevant,
            "new": report.total_new,
            "hot": hot_count,
            "warm": warm_count,
            "cold_dropped": report.cold_dropped,
            "sources_ok": sum(1 for s in report.sources if s.status == "ok"),
            "sources_degraded": len(degraded),
        },
        "sources": [
            {
                "id": s.source_id,
                "platform": s.platform,
                "status": s.status,
                "http": s.http_status,
                "fetched": s.fetched_count,
                "relevant": s.relevant_count,
                "new": s.new_count,
            }
            for s in report.sources
        ],
        "signals": [_compact_signal_dict(s) for s in selected],
        "x_profiles": [
            {
                "handle": p.handle,
                "name": p.name,
                "followers": p.followers,
                "tweets": p.tweets,
                "bio": _truncate(p.bio, 70),
            }
            for p in report.x_profiles[:5]
        ],
        "buying_signals": _bucket_refs("buying_signal"),
        "competitor_pains": _bucket_refs("competitor_pain"),
        "viral_angles": _bucket_refs("viral_angle"),
        "sales_opportunities": _bucket_refs("sales_opportunity"),
        "degraded_sources": degraded,
    }

    cap = min(max_bytes, MAX_DOSSIER_BYTES_HARD)

    def _byte_len(obj: dict) -> int:
        return len(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))

    # Progressive compaction loop until strictly <= cap bytes.
    if _byte_len(dossier) > cap:
        dossier["signals"] = [_compact_signal_dict(s, snippet_len=110) for s in selected[:12]]
    if _byte_len(dossier) > cap:
        for k in ("buying_signals", "competitor_pains", "viral_angles", "sales_opportunities"):
            dossier[k] = dossier[k][:2]
        dossier["signals"] = [_compact_signal_dict(s, snippet_len=80, include_url=False) for s in selected[:8]]
    while _byte_len(dossier) > cap and dossier["signals"]:
        dossier["signals"].pop()
    while _byte_len(dossier) > cap and dossier["degraded_sources"]:
        dossier["degraded_sources"].pop()
    while _byte_len(dossier) > cap and dossier["sources"]:
        dossier["sources"].pop()
    for k in ("sales_opportunities", "viral_angles", "competitor_pains", "buying_signals"):
        while _byte_len(dossier) > cap and dossier[k]:
            dossier[k].pop()

    return dossier


def write_social_dossier(report: SocialMonitorReport, output_path: Path, *, max_bytes: int = 7800) -> int:
    dossier = build_social_dossier(report, max_bytes=max_bytes)
    raw = json.dumps(dossier, ensure_ascii=False, separators=(",", ":"))
    encoded = raw.encode("utf-8")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_bytes(encoded)
    return len(encoded)


# ---------------------------------------------------------------------------
# Runner (live via Scrapling FetcherSession or deterministic dry-run)
# ---------------------------------------------------------------------------


def _default_dry_run_fixtures() -> dict[str, dict]:
    """Compact synthetic fixtures for offline dry-run & unit testing (zero PII)."""
    now_iso = _utc_now().isoformat()
    return {
        "x-remnote": {
            "tweet": {
                "id": "900000000000000001",
                "text": "Switching from Quizlet after the paywall hit right before finals. @someone email@example.com Looking for an Anki FSRS alternative!",
                "created_at": now_iso,
                "likes": 42,
                "replies": 14,
                "views": 1800,
                "author": {"name": "SHOULD_DROP", "screen_name": "SHOULD_DROP"},
            }
        },
        "hn-quizlet-alt": {
            "hits": [
                {
                    "objectID": "9910001",
                    "title": "Looking for a Quizlet alternative with FSRS flashcards before exams",
                    "story_text": "Quizlet put learn mode behind a paywall. Need Anki CSV export and PDF quiz generation.",
                    "points": 38,
                    "num_comments": 19,
                    "created_at": now_iso,
                    "author": "SHOULD_DROP",
                    "_tags": ["story", "author_SHOULD_DROP"],
                },
                {
                    "objectID": "9910002",
                    "title": "Springer Nature serves millions of PDFs",
                    "story_text": "Unrelated infrastructure comment matching substring only.",
                    "points": 50,
                    "num_comments": 10,
                    "created_at": now_iso,
                },
            ]
        },
        "ph-education": (
            f'<?xml version="1.0" encoding="UTF-8"?>'
            f'<feed xmlns="http://www.w3.org/2005/Atom">'
            f'<entry><id>tag:ph:1</id><title>StudyCard AI</title>'
            f'<published>{now_iso}</published>'
            f'<link href="https://www.producthunt.com/products/studycard-ai"/>'
            f'<content>&lt;p&gt;Spaced repetition flashcards from PDFs for exam prep without paywall fatigue&lt;/p&gt;</content>'
            f'<author><name>SHOULD_DROP</name></author></entry></feed>'
        ),
        "ankiweb-paywall": {
            "topics": [
                {
                    "id": 77001,
                    "title": "Quizlet paywall & Anki migration before finals",
                    "slug": "quizlet-paywall-anki-migration",
                    "posts_count": 28,
                    "like_count": 19,
                    "views": 420,
                    "last_posted_at": now_iso,
                }
            ],
            "posts": [
                {
                    "id": 88001,
                    "topic_id": 77001,
                    "created_at": now_iso,
                    "like_count": 12,
                    "username": "SHOULD_DROP",
                    "name": "SHOULD_DROP",
                    "blurb": "Too expensive paywall before exams; switching to spaced repetition flashcards with CSV export.",
                }
            ],
            "users": [{"username": "SHOULD_DROP"}],
        },
        "as-passei-direto-br": {
            "feed": {
                "entry": [
                    {
                        "id": {"label": "dry-pd-1"},
                        "im:rating": {"label": "1"},
                        "title": {"label": "Muito caro antes da prova"},
                        "content": {"label": "Paywall bloqueou tudo na semana de prova do ENEM, trava no celular e quero alternativa."},
                        "updated": {"label": now_iso},
                        "author": {"name": {"label": "SHOULD_DROP"}},
                    }
                ]
            }
        },
        "reddit-anki": {"_simulated_status": 403, "_note": "HTTP 403 simulado; sem bypass."},
    }


def _filter_market(items: list[dict], market: str) -> list[dict]:
    if market == "all":
        return items
    return [i for i in items if i.get("market", "global") == market]


def _classify_http_status(http_status: int) -> SourceStatus:
    if http_status in _BLOCKED_STATUSES:
        return "blocked"
    if http_status == 404:
        return "unavailable"
    if http_status >= 400:
        return "error"
    return "ok"


def _safe_get(session, url: str) -> tuple[SourceStatus, int | None, bytes, str]:
    try:
        resp = session.get(url, stealthy_headers=True)
        http_status = int(resp.status)
        body = bytes(resp.body or b"")
        status = _classify_http_status(http_status)
        if status == "ok" and _is_bot_interstitial(body):
            return "blocked", http_status, b"", f"Interstitial anti-bot (HTTP {http_status}); sem bypass."
        if status == "blocked":
            return "blocked", http_status, b"", f"HTTP {http_status}; bloqueado/rate-limited sem bypass."
        if status == "unavailable":
            return "unavailable", http_status, b"", f"HTTP {http_status}; endpoint público indisponível."
        if status == "error":
            return "error", http_status, b"", f"HTTP {http_status}."
        return "ok", http_status, body, ""
    except Exception as exc:
        return "error", None, b"", f"Erro de rede: {type(exc).__name__}: {str(exc)[:110]}"


def run_social_monitor(
    config: dict,
    *,
    db_path: str | Path = DEFAULT_SOCIAL_DB_PATH,
    market: str = "all",
    dry_run: bool = False,
    dry_run_fixtures: dict | None = None,
    delay_seconds: float = 0.25,
    now: datetime | None = None,
) -> SocialMonitorReport:
    ref_now = now or _utc_now()
    ran_at = ref_now.isoformat()
    mode: Literal["live", "dry-run"] = "dry-run" if dry_run else "live"
    fixtures = dry_run_fixtures if dry_run_fixtures is not None else (_default_dry_run_fixtures() if dry_run else None)

    store = SocialDedupStore(db_path)
    sources: list[SocialSourceStatus] = []
    all_signals: list[SocialSignal] = []
    x_profiles: list[BrandProfileSnapshot] = []
    seen_ids: set[str] = set()
    total_fetched = 0
    total_relevant = 0
    total_new = 0
    cold_dropped = 0

    def _record_items(
        *,
        source_id: str,
        name: str,
        platform: PlatformType,
        src_market: str,
        http_status: int | None,
        raw_items: list[RawSocialItem],
        note: str = "",
    ) -> None:
        nonlocal total_fetched, total_relevant, total_new, cold_dropped
        scored: list[SocialSignal] = []
        for raw in raw_items:
            sig = score_raw_item(raw, config, now=ref_now)
            if sig is None:
                continue
            if sig.signal_id in seen_ids:
                continue
            seen_ids.add(sig.signal_id)
            if sig.tier == "COLD":
                cold_dropped += 1
                continue
            scored.append(sig)

        new_count = store.mark_and_count_new(scored, ran_at)
        total_fetched += len(raw_items)
        total_relevant += len(scored)
        total_new += new_count
        all_signals.extend(scored)
        sources.append(
            SocialSourceStatus(
                source_id=source_id,
                name=name,
                platform=platform,
                market=src_market,
                status="ok",
                http_status=http_status,
                fetched_count=len(raw_items),
                relevant_count=len(scored),
                new_count=new_count,
                note=note or f"{len(scored)} sinais relevantes ({new_count} novos).",
            )
        )

    def _record_degraded(
        *,
        source_id: str,
        name: str,
        platform: PlatformType,
        src_market: str,
        status: SourceStatus,
        http_status: int | None,
        note: str,
    ) -> None:
        sources.append(
            SocialSourceStatus(
                source_id=source_id,
                name=name,
                platform=platform,
                market=src_market,
                status=status,
                http_status=http_status,
                note=note,
            )
        )

    if dry_run and fixtures is not None:
        # Process fixture-backed sources deterministically with zero network.
        for src in _filter_market(config.get("x_accounts", []), market):
            fx = fixtures.get(src["id"])
            if fx is None:
                continue
            if isinstance(fx, dict) and fx.get("_simulated_status"):
                st = _classify_http_status(int(fx["_simulated_status"]))
                _record_degraded(
                    source_id=src["id"], name=src["name"], platform="x",
                    src_market=src.get("market", "global"), status=st,
                    http_status=int(fx["_simulated_status"]), note=fx.get("_note", ""),
                )
                continue
            _record_items(
                source_id=src["id"], name=src["name"], platform="x",
                src_market=src.get("market", "global"), http_status=200,
                raw_items=parse_fxtwitter_payload(fx, src["id"], src.get("market", "global")),
            )
            prof = parse_fxtwitter_profile(fx, src.get("market", "global"))
            if prof is not None:
                x_profiles.append(prof)

        for src in _filter_market(config.get("hn_queries", []), market):
            fx = fixtures.get(src["id"])
            if fx is None:
                continue
            _record_items(
                source_id=src["id"], name=src["name"], platform="hn",
                src_market=src.get("market", "global"), http_status=200,
                raw_items=parse_hn_algolia_payload(fx, src["id"], src.get("market", "global")),
            )

        for src in _filter_market(config.get("reddit_feeds", []), market):
            fx = fixtures.get(src["id"])
            if fx is None:
                continue
            if isinstance(fx, dict) and fx.get("_simulated_status"):
                st = _classify_http_status(int(fx["_simulated_status"]))
                _record_degraded(
                    source_id=src["id"], name=src["name"], platform="reddit",
                    src_market=src.get("market", "global"), status=st,
                    http_status=int(fx["_simulated_status"]), note=fx.get("_note", ""),
                )
                continue
            _record_items(
                source_id=src["id"], name=src["name"], platform="reddit",
                src_market=src.get("market", "global"), http_status=200,
                raw_items=parse_reddit_json_payload(fx, src["id"], src.get("market", "global")),
            )

        for src in _filter_market(config.get("producthunt_feeds", []), market):
            fx = fixtures.get(src["id"])
            if fx is None:
                continue
            _record_items(
                source_id=src["id"], name=src["name"], platform="producthunt",
                src_market=src.get("market", "global"), http_status=200,
                raw_items=parse_producthunt_atom(fx, src["id"], src.get("market", "global")),
            )

        for src in _filter_market(config.get("discourse_forums", []), market):
            fx = fixtures.get(src["id"])
            if fx is None:
                continue
            _record_items(
                source_id=src["id"], name=src["name"], platform="discourse",
                src_market=src.get("market", "global"), http_status=200,
                raw_items=parse_discourse_search_payload(
                    fx, base_url=src["base_url"], source_id=src["id"], market=src.get("market", "global")
                ),
            )

        for src in _filter_market(config.get("devto_tags", []), market):
            fx = fixtures.get(src["id"])
            if fx is None:
                continue
            _record_items(
                source_id=src["id"], name=src["name"], platform="devto",
                src_market=src.get("market", "global"), http_status=200,
                raw_items=parse_devto_payload(fx, src["id"], src.get("market", "global")),
            )

        for src in _filter_market(config.get("app_store_reviews", []), market):
            fx = fixtures.get(src["id"])
            if fx is None:
                continue
            _record_items(
                source_id=src["id"], name=f"{src['name']} (App Store)", platform="appstore",
                src_market=src.get("market", "global"), http_status=200,
                raw_items=parse_appstore_social_payload(fx, src),
            )
    else:
        from scrapling.fetchers import FetcherSession

        req_count = 0

        def _pace() -> None:
            nonlocal req_count
            if req_count > 0 and delay_seconds > 0:
                time.sleep(delay_seconds)
            req_count += 1

        with FetcherSession(impersonate="chrome", timeout=15) as session:
            # 1. X / Twitter public endpoints (fxtwitter & syndication; zero bypass)
            for src in _filter_market(config.get("x_accounts", []), market):
                _pace()
                method = src.get("method", "fxtwitter")
                handle = urllib.parse.quote(str(src["handle"]).strip().lstrip("@"))
                if method == "syndication":
                    url = f"https://syndication.twitter.com/srv/timeline-profile/screen-name/{handle}"
                    st, code, body, note = _safe_get(session, url)
                    if st != "ok":
                        _record_degraded(
                            source_id=src["id"], name=src["name"], platform="x",
                            src_market=src.get("market", "global"), status=st, http_status=code, note=note,
                        )
                    else:
                        _record_degraded(
                            source_id=src["id"], name=src["name"], platform="x",
                            src_market=src.get("market", "global"), status="unavailable",
                            http_status=code, note="Timeline syndication sem JSON público estruturado.",
                        )
                    continue

                raw_items: list[RawSocialItem] = []
                last_status: SourceStatus = "unavailable"
                last_code: int | None = None
                last_note = ""

                # Profile endpoint first
                url = f"https://api.fxtwitter.com/{handle}"
                st, code, body, note = _safe_get(session, url)
                last_status, last_code, last_note = st, code, note
                if st == "ok":
                    try:
                        payload = json.loads(body.decode("utf-8"))
                        raw_items.extend(parse_fxtwitter_payload(payload, src["id"], src.get("market", "global")))
                        prof = parse_fxtwitter_profile(payload, src.get("market", "global"))
                        if prof is not None:
                            x_profiles.append(prof)
                    except Exception as exc:
                        last_status, last_note = "error", f"JSON inválido: {str(exc)[:80]}"

                # Optional curated status IDs
                for sid in src.get("status_ids", []):
                    _pace()
                    s_url = f"https://api.fxtwitter.com/{handle}/status/{urllib.parse.quote(str(sid))}"
                    sst, scode, sbody, snote = _safe_get(session, s_url)
                    if sst == "ok":
                        try:
                            spayload = json.loads(sbody.decode("utf-8"))
                            raw_items.extend(parse_fxtwitter_payload(spayload, src["id"], src.get("market", "global")))
                            last_status, last_code = "ok", scode
                        except Exception:
                            pass
                    elif last_status != "ok":
                        last_status, last_code, last_note = sst, scode, snote

                if raw_items or last_status == "ok":
                    note = (
                        f"Perfil público coletado ({len(x_profiles)} perfis X; timeline requer status_id/auth)."
                        if not raw_items and last_status == "ok"
                        else ""
                    )
                    _record_items(
                        source_id=src["id"], name=src["name"], platform="x",
                        src_market=src.get("market", "global"), http_status=last_code,
                        raw_items=raw_items, note=note,
                    )
                else:
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="x",
                        src_market=src.get("market", "global"), status=last_status,
                        http_status=last_code, note=last_note or "X público indisponível sem login/bypass.",
                    )

            # 2. Hacker News Algolia API
            for src in _filter_market(config.get("hn_queries", []), market):
                _pace()
                endpoint = "search_by_date" if src.get("mode") == "search_by_date" else "search"
                params = urllib.parse.urlencode(
                    {
                        "query": src["query"],
                        "tags": src.get("tags", "(story,comment)"),
                        "hitsPerPage": int(src.get("hits_per_page", 15)),
                    }
                )
                url = f"https://hn.algolia.com/api/v1/{endpoint}?{params}"
                st, code, body, note = _safe_get(session, url)
                if st != "ok":
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="hn",
                        src_market=src.get("market", "global"), status=st, http_status=code, note=note,
                    )
                    continue
                try:
                    payload = json.loads(body.decode("utf-8"))
                    _record_items(
                        source_id=src["id"], name=src["name"], platform="hn",
                        src_market=src.get("market", "global"), http_status=code,
                        raw_items=parse_hn_algolia_payload(payload, src["id"], src.get("market", "global")),
                    )
                except Exception as exc:
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="hn",
                        src_market=src.get("market", "global"), status="error",
                        http_status=code, note=f"JSON HN inválido: {str(exc)[:80]}",
                    )

            # 3. Reddit public JSON (gracefully marked blocked on 403/429)
            for src in _filter_market(config.get("reddit_feeds", []), market):
                _pace()
                st, code, body, note = _safe_get(session, src["url"])
                if st != "ok":
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="reddit",
                        src_market=src.get("market", "global"), status=st, http_status=code, note=note,
                    )
                    continue
                try:
                    payload = json.loads(body.decode("utf-8"))
                    _record_items(
                        source_id=src["id"], name=src["name"], platform="reddit",
                        src_market=src.get("market", "global"), http_status=code,
                        raw_items=parse_reddit_json_payload(payload, src["id"], src.get("market", "global")),
                    )
                except Exception as exc:
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="reddit",
                        src_market=src.get("market", "global"), status="error",
                        http_status=code, note=f"JSON Reddit inválido: {str(exc)[:80]}",
                    )

            # 4. Product Hunt public Atom XML
            for src in _filter_market(config.get("producthunt_feeds", []), market):
                _pace()
                st, code, body, note = _safe_get(session, src["url"])
                if st != "ok":
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="producthunt",
                        src_market=src.get("market", "global"), status=st, http_status=code, note=note,
                    )
                    continue
                try:
                    _record_items(
                        source_id=src["id"], name=src["name"], platform="producthunt",
                        src_market=src.get("market", "global"), http_status=code,
                        raw_items=parse_producthunt_atom(body, src["id"], src.get("market", "global")),
                    )
                except Exception as exc:
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="producthunt",
                        src_market=src.get("market", "global"), status="error",
                        http_status=code, note=f"XML PH inválido: {str(exc)[:80]}",
                    )

            # 5. Public Discourse forums (AnkiWeb, Obsidian)
            for src in _filter_market(config.get("discourse_forums", []), market):
                _pace()
                q = urllib.parse.quote(src["query"])
                url = f"{src['base_url'].rstrip('/')}/search.json?q={q}"
                st, code, body, note = _safe_get(session, url)
                if st != "ok":
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="discourse",
                        src_market=src.get("market", "global"), status=st, http_status=code, note=note,
                    )
                    continue
                try:
                    payload = json.loads(body.decode("utf-8"))
                    _record_items(
                        source_id=src["id"], name=src["name"], platform="discourse",
                        src_market=src.get("market", "global"), http_status=code,
                        raw_items=parse_discourse_search_payload(
                            payload, base_url=src["base_url"], source_id=src["id"], market=src.get("market", "global")
                        ),
                    )
                except Exception as exc:
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="discourse",
                        src_market=src.get("market", "global"), status="error",
                        http_status=code, note=f"JSON Discourse inválido: {str(exc)[:80]}",
                    )

            # 6. DEV.to public JSON API (relevance-filtered)
            for src in _filter_market(config.get("devto_tags", []), market):
                _pace()
                params = urllib.parse.urlencode({"tag": src["tag"], "per_page": int(src.get("per_page", 15))})
                url = f"https://dev.to/api/articles?{params}"
                st, code, body, note = _safe_get(session, url)
                if st != "ok":
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="devto",
                        src_market=src.get("market", "global"), status=st, http_status=code, note=note,
                    )
                    continue
                try:
                    payload = json.loads(body.decode("utf-8"))
                    if not isinstance(payload, list):
                        raise ValueError("lista esperada")
                    _record_items(
                        source_id=src["id"], name=src["name"], platform="devto",
                        src_market=src.get("market", "global"), http_status=code,
                        raw_items=parse_devto_payload(payload, src["id"], src.get("market", "global")),
                    )
                except Exception as exc:
                    _record_degraded(
                        source_id=src["id"], name=src["name"], platform="devto",
                        src_market=src.get("market", "global"), status="error",
                        http_status=code, note=f"JSON DEV.to inválido: {str(exc)[:80]}",
                    )

            # 7. App Store public RSS JSON (US + BR top competitors)
            for src in _filter_market(config.get("app_store_reviews", []), market):
                _pace()
                url = (
                    f"https://itunes.apple.com/{src['country']}/rss/customerreviews/"
                    f"id={src['app_id']}/sortBy=mostRecent/json"
                )
                st, code, body, note = _safe_get(session, url)
                if st != "ok":
                    _record_degraded(
                        source_id=src["id"], name=f"{src['name']} (App Store)", platform="appstore",
                        src_market=src.get("market", "global"), status=st, http_status=code, note=note,
                    )
                    continue
                try:
                    payload = json.loads(body.decode("utf-8"))
                    _record_items(
                        source_id=src["id"], name=f"{src['name']} (App Store)", platform="appstore",
                        src_market=src.get("market", "global"), http_status=code,
                        raw_items=parse_appstore_social_payload(payload, src),
                    )
                except Exception as exc:
                    _record_degraded(
                        source_id=src["id"], name=f"{src['name']} (App Store)", platform="appstore",
                        src_market=src.get("market", "global"), status="error",
                        http_status=code, note=f"JSON App Store inválido: {str(exc)[:80]}",
                    )

    all_signals.sort(key=lambda s: s.score, reverse=True)
    return SocialMonitorReport(
        ran_at=ran_at,
        mode=mode,
        market=market,
        sources=sources,
        signals=all_signals,
        x_profiles=x_profiles,
        total_fetched=total_fetched,
        total_relevant=total_relevant,
        total_new=total_new,
        cold_dropped=cold_dropped,
    )


def _configure_utf8_stdout() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8")
        except Exception:
            pass


def main(argv: list[str] | None = None) -> int:
    import argparse

    _configure_utf8_stdout()
    parser = argparse.ArgumentParser(description="stude.now Social & Market Intelligence collector (R$ 0)")
    parser.add_argument("--dry-run", action="store_true", help="Use local fixtures (zero network).")
    parser.add_argument("--market", choices=("all", "global", "br"), default="all")
    parser.add_argument("--targets", default=str(DEFAULT_SOCIAL_TARGETS_PATH))
    parser.add_argument("--output", default=str(DEFAULT_SOCIAL_DOSSIER_PATH))
    parser.add_argument("--db-path", default=str(DEFAULT_SOCIAL_DB_PATH))
    args = parser.parse_args(argv)

    config = json.loads(Path(args.targets).read_text(encoding="utf-8"))
    report = run_social_monitor(
        config,
        db_path=args.db_path,
        market=args.market,
        dry_run=args.dry_run,
    )
    out_path = Path(args.output)
    size_bytes = write_social_dossier(report, out_path, max_bytes=int(config.get("max_dossier_bytes", 7800)))

    ok_n = sum(1 for s in report.sources if s.status == "ok")
    blocked_n = sum(1 for s in report.sources if s.status == "blocked")
    unavail_n = sum(1 for s in report.sources if s.status == "unavailable")
    err_n = sum(1 for s in report.sources if s.status == "error")
    hot_n = sum(1 for s in report.signals if s.tier == "HOT")
    warm_n = sum(1 for s in report.signals if s.tier == "WARM")

    print(
        f"[social] mode={report.mode} market={report.market} "
        f"sources_ok={ok_n} blocked={blocked_n} unavailable={unavail_n} error={err_n}"
    )
    print(
        f"[social] fetched={report.total_fetched} relevant={report.total_relevant} "
        f"new={report.total_new} hot={hot_n} warm={warm_n} cold_dropped={report.cold_dropped}"
    )
    print(f"[social] dossier={out_path} bytes={size_bytes}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
