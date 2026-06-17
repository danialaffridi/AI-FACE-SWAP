"""Redis-backed queue with a graceful in-process fallback.

When Redis is reachable, jobs are enqueued to RQ and executed by the worker
process. When Redis is unavailable (e.g. local dev without Docker), jobs run in
a background thread inside the API process so the app still works end-to-end.
"""
from __future__ import annotations

import json
import logging
import threading
from functools import lru_cache

from .config import settings

logger = logging.getLogger("faceforge.queue")

_redis_available: bool | None = None


@lru_cache
def get_redis():
    import redis

    return redis.from_url(settings.redis_url)


@lru_cache
def get_queue():
    from rq import Queue

    return Queue(
        settings.queue_name,
        connection=get_redis(),
        default_timeout=60 * 60 * 2,
    )


def redis_available() -> bool:
    """Cached health check so we only probe Redis once per process."""
    global _redis_available
    if _redis_available is not None:
        return _redis_available
    try:
        get_redis().ping()
        _redis_available = True
        logger.info("Redis available — using RQ worker queue.")
    except Exception:
        _redis_available = False
        logger.warning(
            "Redis unavailable — running jobs in-process (no-Docker dev mode)."
        )
    return _redis_available


def enqueue_job(job_id: str) -> None:
    """Schedule a job either via RQ or an in-process thread."""
    from .services.jobs import process_job

    if redis_available():
        get_queue().enqueue(process_job, job_id, job_id=job_id)
    else:
        thread = threading.Thread(target=process_job, args=(job_id,), daemon=True)
        thread.start()


# ─── Progress channel (no-ops safely when Redis is down) ──
def _progress_key(job_id: str) -> str:
    return f"faceforge:progress:{job_id}"


def publish_progress(job_id: str, payload: dict) -> None:
    if not redis_available():
        return
    try:
        r = get_redis()
        data = json.dumps(payload)
        r.set(_progress_key(job_id), data, ex=60 * 60)
        r.publish(_progress_key(job_id), data)
    except Exception:
        pass


def read_progress(job_id: str) -> dict | None:
    if not redis_available():
        return None
    try:
        raw = get_redis().get(_progress_key(job_id))
        return json.loads(raw) if raw else None
    except Exception:
        return None
