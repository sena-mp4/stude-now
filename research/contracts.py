from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class PricingSnapshotResult(BaseModel):
    target_id: str
    name: str
    market: str
    url: str
    status: Literal["baseline", "unchanged", "changed", "blocked", "error"]
    http_status: int | None = None
    content_hash: str = ""
    price_lines: list[str] = Field(default_factory=list)
    added_lines: list[str] = Field(default_factory=list)
    removed_lines: list[str] = Field(default_factory=list)
    note: str = ""


class PricingReport(BaseModel):
    ran_at: str
    targets: list[PricingSnapshotResult] = Field(default_factory=list)
    changed_count: int = 0
    blocked_count: int = 0
    error_count: int = 0


class ReviewItem(BaseModel):
    # Intentionally excludes reviewer author/username to enforce zero PII.
    review_id: str
    target_id: str
    competitor: str
    country: str
    rating: int = Field(ge=1, le=5)
    title: str = ""
    content: str = ""
    version: str = ""
    updated_at: str = ""


class CompetitorReviewSummary(BaseModel):
    target_id: str
    name: str
    market: str
    country: str
    status: Literal["ok", "blocked", "error"]
    fetched_count: int = 0
    new_count: int = 0
    avg_rating: float = 0.0
    negative_count: int = 0
    top_themes: list[str] = Field(default_factory=list)
    sample_complaints: list[str] = Field(default_factory=list)
    note: str = ""


class ReviewsReport(BaseModel):
    ran_at: str
    competitors: list[CompetitorReviewSummary] = Field(default_factory=list)
    total_fetched: int = 0
    total_new: int = 0
    reviews: list[ReviewItem] = Field(default_factory=list)


class ThemeSignal(BaseModel):
    theme_id: str
    label: str
    stude_angle: str
    mention_count: int = 0
    negative_mentions: int = 0
    competitors_affected: list[str] = Field(default_factory=list)
    sample_quotes: list[str] = Field(default_factory=list)


class InternalProductSnapshot(BaseModel):
    available: bool = False
    note: str = ""
    profiles_total: int = 0
    classes_total: int = 0
    questions_total: int = 0
    materials_by_kind: dict[str, int] = Field(default_factory=dict)
    paid_events_total: int = 0


class RequestsReport(BaseModel):
    ran_at: str
    themes: list[ThemeSignal] = Field(default_factory=list)
    internal_snapshot: InternalProductSnapshot = Field(default_factory=InternalProductSnapshot)


class ResearchRunReport(BaseModel):
    run_id: str
    ran_at: str
    mode: Literal["live", "dry-run"]
    market: str
    pricing: PricingReport | None = None
    reviews: ReviewsReport | None = None
    requests: RequestsReport | None = None
    brief_path: str | None = None
    docs_brief_path: str | None = None
    gemini_synthesis: str | None = None
    email_sent: bool = False
