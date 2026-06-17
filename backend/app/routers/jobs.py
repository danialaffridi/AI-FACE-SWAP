"""Face-swap job endpoints: create, track, stream progress, download."""
from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sse_starlette.sse import EventSourceResponse

from fastapi import Query

from ..database import get_db
from ..deps import get_current_user
from ..models import Job, JobStatus, MediaAsset, User
from ..queue import enqueue_job, get_redis, read_progress, redis_available
from ..schemas import AssetOut, JobCreate, JobDetail, JobLogOut, JobOut
from ..security import decode_token
from .media import _serialize

router = APIRouter(prefix="/jobs", tags=["jobs"])


async def _owned_job(db: AsyncSession, job_id: str, user: User) -> Job:
    job = await db.get(Job, job_id)
    if job is None or job.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.post("", response_model=JobOut, status_code=201)
async def create_job(
    payload: JobCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> JobOut:
    source = await db.get(MediaAsset, payload.source_asset_id)
    target = await db.get(MediaAsset, payload.target_asset_id)
    if not source or source.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Source asset not found")
    if not target or target.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Target asset not found")

    job = Job(
        owner_id=user.id,
        project_id=payload.project_id,
        type=payload.type,
        source_asset_id=payload.source_asset_id,
        target_asset_id=payload.target_asset_id,
        target_face_indices=payload.target_face_indices,
        options=payload.options.model_dump(),
        status=JobStatus.QUEUED,
    )
    db.add(job)
    await db.flush()
    job_id = job.id

    # enqueue for the worker (commit happens via get_db dependency)
    await db.commit()
    enqueue_job(job_id)

    refreshed = await db.get(Job, job_id)
    return JobOut.model_validate(refreshed)


@router.get("", response_model=list[JobOut])
async def list_jobs(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[JobOut]:
    rows = await db.scalars(
        select(Job).where(Job.owner_id == user.id).order_by(Job.created_at.desc())
    )
    return [JobOut.model_validate(j) for j in rows.all()]


@router.get("/{job_id}", response_model=JobDetail)
async def get_job(
    job_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> JobDetail:
    job = await db.scalar(
        select(Job).where(Job.id == job_id).options(selectinload(Job.logs))
    )
    if job is None or job.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Job not found")

    detail = JobDetail.model_validate(job)
    detail.logs = [JobLogOut.model_validate(log) for log in job.logs]

    async def _asset(asset_id: str | None) -> AssetOut | None:
        if not asset_id:
            return None
        asset = await db.get(MediaAsset, asset_id)
        return _serialize(asset) if asset else None

    detail.source = await _asset(job.source_asset_id)
    detail.target = await _asset(job.target_asset_id)
    detail.output = await _asset(job.output_asset_id)
    return detail


@router.get("/{job_id}/stream")
async def stream_progress(
    job_id: str,
    token: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    payload = decode_token(token or "")
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or missing token")
    user = await db.get(User, payload["sub"])
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid token")
    await _owned_job(db, job_id, user)

    async def event_generator():
        # Without Redis there is no pub/sub channel; the client polls instead.
        if not redis_available():
            yield {"event": "info", "data": json.dumps({"polling": True})}
            return

        # emit any cached snapshot immediately
        snapshot = read_progress(job_id)
        if snapshot:
            yield {"event": "progress", "data": json.dumps(snapshot)}

        pubsub = get_redis().pubsub()
        pubsub.subscribe(f"faceforge:progress:{job_id}")
        try:
            while True:
                message = pubsub.get_message(
                    ignore_subscribe_messages=True, timeout=1.0
                )
                if message and message.get("type") == "message":
                    data = message["data"]
                    if isinstance(data, bytes):
                        data = data.decode()
                    yield {"event": "progress", "data": data}
                    parsed = json.loads(data)
                    if parsed.get("status") in {"completed", "failed", "cancelled"}:
                        break
                await asyncio.sleep(0.2)
        finally:
            pubsub.close()

    return EventSourceResponse(event_generator())


@router.post("/{job_id}/cancel", response_model=JobOut)
async def cancel_job(
    job_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> JobOut:
    job = await _owned_job(db, job_id, user)
    if job.status in {JobStatus.COMPLETED, JobStatus.FAILED}:
        raise HTTPException(status_code=400, detail="Job already finished")
    job.status = JobStatus.CANCELLED
    db.add(job)
    await db.flush()
    try:
        from rq.job import Job as RQJob

        rq_job = RQJob.fetch(job_id, connection=get_redis())
        rq_job.cancel()
    except Exception:
        pass
    return JobOut.model_validate(job)


@router.delete("/{job_id}", status_code=204, response_class=Response)
async def delete_job(
    job_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    job = await _owned_job(db, job_id, user)
    await db.delete(job)
    return Response(status_code=204)
