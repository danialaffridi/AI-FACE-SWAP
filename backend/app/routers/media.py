"""Media upload, download, and face-detection endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import settings
from ..database import get_db
from ..deps import get_current_user
from ..models import AssetKind, MediaAsset, User
from ..schemas import AssetOut, DetectedFace
from ..security import decode_token
from ..services.storage import storage

router = APIRouter(prefix="/media", tags=["media"])


def _asset_url(asset_id: str) -> str:
    return f"{settings.api_prefix}/media/{asset_id}/file"


def _serialize(asset: MediaAsset) -> AssetOut:
    out = AssetOut.model_validate(asset)
    out.url = _asset_url(asset.id)
    return out


def _probe(path: str, is_video: bool) -> dict:
    """Read dimensions / duration without keeping heavy refs around."""
    import cv2

    info: dict = {"width": None, "height": None, "duration": None}
    if is_video:
        cap = cv2.VideoCapture(path)
        if cap.isOpened():
            info["width"] = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            info["height"] = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            fps = cap.get(cv2.CAP_PROP_FPS) or 0
            frames = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
            info["duration"] = round(frames / fps, 2) if fps else None
        cap.release()
    else:
        img = cv2.imread(path)
        if img is not None:
            info["height"], info["width"] = img.shape[:2]
    return info


@router.post("/upload", response_model=AssetOut, status_code=201)
async def upload(
    file: UploadFile,
    kind: AssetKind = Query(default=AssetKind.TARGET),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AssetOut:
    filename = file.filename or "upload.bin"
    if not storage.is_supported(filename):
        raise HTTPException(status_code=400, detail="Unsupported file format")

    data = await file.read()
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="File too large")

    path = await run_in_threadpool(storage.save_bytes, user.id, filename, data)
    is_video = storage.is_video(filename)
    info = await run_in_threadpool(_probe, str(path), is_video)

    asset = MediaAsset(
        owner_id=user.id,
        kind=kind,
        filename=filename,
        storage_path=str(path.relative_to(storage.base)),
        mime_type=storage.guess_mime(filename),
        size_bytes=len(data),
        width=info["width"],
        height=info["height"],
        duration_seconds=info["duration"],
    )
    db.add(asset)
    await db.flush()
    return _serialize(asset)


@router.get("", response_model=list[AssetOut])
async def list_media(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[AssetOut]:
    rows = await db.scalars(
        select(MediaAsset)
        .where(MediaAsset.owner_id == user.id)
        .order_by(MediaAsset.created_at.desc())
    )
    return [_serialize(a) for a in rows.all()]


async def _owned_asset(db: AsyncSession, asset_id: str, user: User) -> MediaAsset:
    asset = await db.get(MediaAsset, asset_id)
    if asset is None or asset.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset


@router.get("/{asset_id}", response_model=AssetOut)
async def get_media(
    asset_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AssetOut:
    return _serialize(await _owned_asset(db, asset_id, user))


@router.get("/{asset_id}/file")
async def get_media_file(
    asset_id: str,
    token: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    # Accept the bearer token via query param so the file can be referenced
    # directly from <img>/<video> elements that cannot set headers.
    payload = decode_token(token or "")
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or missing token")
    user = await db.get(User, payload["sub"])
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid token")

    asset = await _owned_asset(db, asset_id, user)
    path = storage.resolve(asset.storage_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="File missing")
    return FileResponse(path, media_type=asset.mime_type, filename=asset.filename)


@router.post("/{asset_id}/detect", response_model=list[DetectedFace])
async def detect_faces(
    asset_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[DetectedFace]:
    asset = await _owned_asset(db, asset_id, user)
    path = str(storage.resolve(asset.storage_path))

    try:
        from ..face_engine import get_engine

        engine = get_engine()
        if storage.is_video(asset.filename):
            faces, _ = await run_in_threadpool(engine.detect_video_first_frame, path)
        else:
            faces = await run_in_threadpool(engine.detect_image, path)
    except ModuleNotFoundError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "AI engine not installed on the server "
                f"({exc.name}). Install InsightFace + ONNX Runtime to enable "
                "face detection."
            ),
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Detection failed: {exc}")

    payload = [f.to_dict() for f in faces]
    asset.faces = {"faces": payload, "count": len(payload)}
    db.add(asset)
    await db.flush()
    return [DetectedFace(**f) for f in payload]
