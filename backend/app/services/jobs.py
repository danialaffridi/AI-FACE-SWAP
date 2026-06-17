"""Job orchestration executed by the RQ worker (synchronous context)."""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from ..config import settings
from ..models import AssetKind, Job, JobLog, JobStatus, JobType, MediaAsset
from ..queue import publish_progress
from .storage import storage

logger = logging.getLogger("faceforge.jobs")


def _sync_url() -> str:
    """Convert the async DB URL to a sync driver for the worker context."""
    url = settings.database_url
    url = url.replace("+asyncpg", "+psycopg2")
    url = url.replace("+aiosqlite", "")  # sqlite+aiosqlite -> sqlite
    return url


_connect_args = {"check_same_thread": False} if "sqlite" in _sync_url() else {}
_engine = create_engine(
    _sync_url(), pool_pre_ping=True, future=True, connect_args=_connect_args
)
SyncSession: sessionmaker[Session] = sessionmaker(bind=_engine, expire_on_commit=False)


def _log(db: Session, job: Job, message: str, level: str = "info") -> None:
    db.add(JobLog(job_id=job.id, message=message, level=level))
    db.commit()
    logger.info("[job %s] %s", job.id, message)


def _set_progress(
    db: Session, job: Job, progress: float, stage: str, status: JobStatus | None = None
) -> None:
    job.progress = round(float(progress), 2)
    job.stage_message = stage
    if status is not None:
        job.status = status
    db.add(job)
    db.commit()
    publish_progress(
        job.id,
        {
            "job_id": job.id,
            "progress": job.progress,
            "stage": stage,
            "status": (status or job.status).value,
        },
    )


def process_job(job_id: str) -> None:
    """RQ entrypoint. Runs the full swap pipeline and persists results."""
    from ..face_engine import get_engine

    db = SyncSession()
    try:
        job = db.get(Job, job_id)
        if job is None:
            logger.error("Job %s not found", job_id)
            return

        job.started_at = datetime.now(timezone.utc)
        _set_progress(db, job, 1, "Starting", JobStatus.DETECTING)
        _log(db, job, "Job started")

        source = db.get(MediaAsset, job.source_asset_id)
        target = db.get(MediaAsset, job.target_asset_id)
        if source is None or target is None:
            raise ValueError("Source or target asset missing")

        source_path = str(storage.resolve(source.storage_path))
        target_path = str(storage.resolve(target.storage_path))

        out_ext = ".jpg" if job.type == JobType.IMAGE else ".mp4"
        out_key, out_path = storage.new_path(job.owner_id, f"output{out_ext}")
        out_path.parent.mkdir(parents=True, exist_ok=True)

        engine = get_engine()
        options = job.options or {}
        indices = job.target_face_indices or []

        def on_progress(pct: float, stage: str) -> None:
            status = JobStatus.PROCESSING
            if "Enhanc" in stage:
                status = JobStatus.ENHANCING
            elif "Render" in stage or "Mux" in stage or "Writing" in stage:
                status = JobStatus.RENDERING
            elif "Detect" in stage:
                status = JobStatus.DETECTING
            _set_progress(db, job, pct, stage, status)

        _log(db, job, f"Processing {job.type.value} swap")
        if job.type == JobType.IMAGE:
            result = engine.swap_image(
                source_path, target_path, str(out_path),
                face_indices=indices, options=options, progress=on_progress,
            )
        else:
            result = engine.swap_video(
                source_path, target_path, str(out_path),
                face_indices=indices, options=options, progress=on_progress,
            )

        # register output asset
        final_path = Path(result.output_path)
        out_asset = MediaAsset(
            owner_id=job.owner_id,
            kind=AssetKind.OUTPUT,
            filename=final_path.name,
            storage_path=str(final_path.relative_to(storage.base))
            if str(final_path).startswith(str(storage.base))
            else str(final_path),
            mime_type=storage.guess_mime(final_path.name),
            size_bytes=final_path.stat().st_size if final_path.exists() else 0,
            width=result.width,
            height=result.height,
            duration_seconds=result.duration,
        )
        db.add(out_asset)
        db.flush()

        job.output_asset_id = out_asset.id
        job.quality_score = result.quality_score
        job.confidence = result.confidence
        job.metrics = result.metrics
        job.finished_at = datetime.now(timezone.utc)
        _set_progress(db, job, 100, "Completed", JobStatus.COMPLETED)
        _log(db, job, f"Completed — quality {result.quality_score}, "
                      f"confidence {result.confidence}")

    except Exception as exc:  # noqa: BLE001
        logger.exception("Job %s failed", job_id)
        db.rollback()
        job = db.get(Job, job_id)
        if job is not None:
            job.status = JobStatus.FAILED
            job.error = str(exc)
            job.finished_at = datetime.now(timezone.utc)
            db.add(job)
            db.add(JobLog(job_id=job.id, level="error", message=str(exc)))
            db.commit()
            publish_progress(
                job.id,
                {"job_id": job.id, "progress": job.progress,
                 "stage": "Failed", "status": "failed", "error": str(exc)},
            )
    finally:
        db.close()
