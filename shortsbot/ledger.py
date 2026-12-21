"""Stage 8: SQLite job ledger for stage tracking, deduplication, and --resume."""

from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from shortsbot.config import normalize_topic, slugify

STAGE_ORDER = ["script", "voice", "footage", "captions", "render", "publish"]


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


@dataclass
class JobRecord:
    id: int
    topic: str
    normalized_topic: str
    slug: str
    status: str
    last_completed_stage: str | None
    stages: dict[str, str]
    output_dir: str
    video_path: str | None
    youtube_url: str | None
    instagram_dir: str | None
    postiz_post_id: str | None
    error: str | None
    created_at: str
    updated_at: str
    published_at: str | None


class JobLedger:
    """SQLite persistence for ShortsBot pipeline runs."""

    def __init__(self, db_path: str | Path = "./jobs.db") -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS jobs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    topic TEXT NOT NULL,
                    normalized_topic TEXT NOT NULL,
                    slug TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    last_completed_stage TEXT,
                    stages_json TEXT NOT NULL DEFAULT '{}',
                    output_dir TEXT NOT NULL,
                    video_path TEXT,
                    youtube_url TEXT,
                    instagram_dir TEXT,
                    postiz_post_id TEXT,
                    error TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    published_at TEXT
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_jobs_norm_topic ON jobs(normalized_topic)"
            )

    @staticmethod
    def _row_to_record(row: sqlite3.Row) -> JobRecord:
        return JobRecord(
            id=int(row["id"]),
            topic=str(row["topic"]),
            normalized_topic=str(row["normalized_topic"]),
            slug=str(row["slug"]),
            status=str(row["status"]),
            last_completed_stage=row["last_completed_stage"],
            stages=json.loads(row["stages_json"] or "{}"),
            output_dir=str(row["output_dir"]),
            video_path=row["video_path"],
            youtube_url=row["youtube_url"],
            instagram_dir=row["instagram_dir"],
            postiz_post_id=row["postiz_post_id"],
            error=row["error"],
            created_at=str(row["created_at"]),
            updated_at=str(row["updated_at"]),
            published_at=row["published_at"],
        )

    def is_published(self, topic: str) -> bool:
        norm = normalize_topic(topic)
        with self._connect() as conn:
            row = conn.execute(
                "SELECT 1 FROM jobs WHERE normalized_topic = ? AND status = 'published' LIMIT 1",
                (norm,),
            ).fetchone()
            return row is not None

    def get_latest_job(self, topic: str) -> JobRecord | None:
        norm = normalize_topic(topic)
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM jobs WHERE normalized_topic = ? ORDER BY id DESC LIMIT 1",
                (norm,),
            ).fetchone()
            return self._row_to_record(row) if row else None

    def get_failed_jobs(self) -> list[JobRecord]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM jobs WHERE status IN ('failed', 'running') ORDER BY id ASC"
            ).fetchall()
            return [self._row_to_record(r) for r in rows]

    def known_normalized_topics(self) -> set[str]:
        with self._connect() as conn:
            rows = conn.execute("SELECT DISTINCT normalized_topic FROM jobs").fetchall()
            return {str(r["normalized_topic"]) for r in rows}

    def count_jobs_today(self) -> int:
        today_prefix = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        with self._connect() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM jobs WHERE created_at LIKE ? AND status IN ('completed', 'published')",
                (f"{today_prefix}%",),
            ).fetchone()
            return int(row["cnt"]) if row else 0

    def create_or_resume_job(self, topic: str, base_output_dir: Path, resume: bool = False) -> JobRecord:
        norm = normalize_topic(topic)
        if resume:
            existing = self.get_latest_job(topic)
            if existing and existing.status in ("failed", "running", "pending"):
                now = _utc_now()
                with self._connect() as conn:
                    conn.execute(
                        "UPDATE jobs SET status = 'running', error = NULL, updated_at = ? WHERE id = ?",
                        (now, existing.id),
                    )
                updated = self.get_by_id(existing.id)
                assert updated is not None
                return updated

        slug = slugify(topic)
        out_dir = str(base_output_dir / slug)
        now = _utc_now()
        stages = {stage: "pending" for stage in STAGE_ORDER}
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO jobs (
                    topic, normalized_topic, slug, status, last_completed_stage,
                    stages_json, output_dir, created_at, updated_at
                ) VALUES (?, ?, ?, 'running', NULL, ?, ?, ?, ?)
                """,
                (topic, norm, slug, json.dumps(stages), out_dir, now, now),
            )
            job_id = int(cur.lastrowid)
        created = self.get_by_id(job_id)
        assert created is not None
        return created

    def get_by_id(self, job_id: int) -> JobRecord | None:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
            return self._row_to_record(row) if row else None

    def mark_stage_done(
        self,
        job_id: int,
        stage: str,
        **extra_fields: Any,
    ) -> JobRecord:
        job = self.get_by_id(job_id)
        if job is None:
            raise ValueError(f"Unknown job id {job_id}")
        stages = dict(job.stages)
        stages[stage] = "done"
        now = _utc_now()

        sets = ["stages_json = ?", "last_completed_stage = ?", "updated_at = ?"]
        params: list[Any] = [json.dumps(stages), stage, now]
        for key in ("video_path", "youtube_url", "instagram_dir", "postiz_post_id"):
            if key in extra_fields and extra_fields[key] is not None:
                sets.append(f"{key} = ?")
                params.append(str(extra_fields[key]))
        params.append(job_id)

        with self._connect() as conn:
            conn.execute(f"UPDATE jobs SET {', '.join(sets)} WHERE id = ?", params)
        updated = self.get_by_id(job_id)
        assert updated is not None
        return updated

    def mark_completed(self, job_id: int, published: bool = False) -> None:
        now = _utc_now()
        status = "published" if published else "completed"
        pub_at = now if published else None
        with self._connect() as conn:
            conn.execute(
                "UPDATE jobs SET status = ?, error = NULL, updated_at = ?, published_at = COALESCE(?, published_at) WHERE id = ?",
                (status, now, pub_at, job_id),
            )

    def mark_failed(self, job_id: int, stage: str, error: str) -> None:
        job = self.get_by_id(job_id)
        stages = dict(job.stages) if job else {}
        stages[stage] = "failed"
        now = _utc_now()
        with self._connect() as conn:
            conn.execute(
                "UPDATE jobs SET status = 'failed', stages_json = ?, error = ?, updated_at = ? WHERE id = ?",
                (json.dumps(stages), error[:2000], now, job_id),
            )
