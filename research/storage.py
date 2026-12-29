from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable, Iterator

from contracts import ReviewItem


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class ResearchStorage:
    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.init_db()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            with conn:
                yield conn
        finally:
            conn.close()

    def init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS pricing_snapshots (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id TEXT NOT NULL,
                    target_id TEXT NOT NULL,
                    fetched_at TEXT NOT NULL,
                    status TEXT NOT NULL,
                    content_hash TEXT NOT NULL,
                    price_lines_json TEXT NOT NULL,
                    markdown_excerpt TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_pricing_target_id
                    ON pricing_snapshots (target_id, id DESC);

                CREATE TABLE IF NOT EXISTS reviews_seen (
                    review_id TEXT PRIMARY KEY,
                    target_id TEXT NOT NULL,
                    country TEXT NOT NULL,
                    rating INTEGER NOT NULL,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    first_seen_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_reviews_target
                    ON reviews_seen (target_id);

                CREATE TABLE IF NOT EXISTS runs (
                    run_id TEXT PRIMARY KEY,
                    ran_at TEXT NOT NULL,
                    mode TEXT NOT NULL,
                    summary_json TEXT NOT NULL
                );
                """
            )

    def get_latest_pricing_snapshot(self, target_id: str) -> dict | None:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT run_id, target_id, fetched_at, status, content_hash, price_lines_json, markdown_excerpt
                FROM pricing_snapshots
                WHERE target_id = ?
                ORDER BY id DESC
                LIMIT 1
                """,
                (target_id,),
            ).fetchone()
        if not row:
            return None
        return {
            "run_id": row["run_id"],
            "target_id": row["target_id"],
            "fetched_at": row["fetched_at"],
            "status": row["status"],
            "content_hash": row["content_hash"],
            "price_lines": json.loads(row["price_lines_json"]),
            "markdown_excerpt": row["markdown_excerpt"],
        }

    def save_pricing_snapshot(
        self,
        *,
        run_id: str,
        target_id: str,
        status: str,
        content_hash: str,
        price_lines: list[str],
        markdown_excerpt: str,
        fetched_at: str | None = None,
    ) -> None:
        ts = fetched_at or _utc_now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO pricing_snapshots
                    (run_id, target_id, fetched_at, status, content_hash, price_lines_json, markdown_excerpt)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    run_id,
                    target_id,
                    ts,
                    status,
                    content_hash,
                    json.dumps(price_lines, ensure_ascii=False),
                    markdown_excerpt[:4000],
                ),
            )

    def upsert_reviews(self, items: Iterable[ReviewItem], first_seen_at: str | None = None) -> int:
        ts = first_seen_at or _utc_now_iso()
        inserted = 0
        with self._connect() as conn:
            for item in items:
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO reviews_seen
                        (review_id, target_id, country, rating, title, content, updated_at, first_seen_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item.review_id,
                        item.target_id,
                        item.country,
                        item.rating,
                        item.title,
                        item.content,
                        item.updated_at,
                        ts,
                    ),
                )
                inserted += cur.rowcount if cur.rowcount and cur.rowcount > 0 else 0
        return inserted

    def save_run(self, *, run_id: str, ran_at: str, mode: str, summary: dict) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO runs (run_id, ran_at, mode, summary_json)
                VALUES (?, ?, ?, ?)
                """,
                (run_id, ran_at, mode, json.dumps(summary, ensure_ascii=False)),
            )
