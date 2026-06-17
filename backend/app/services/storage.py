"""Local filesystem storage service.

Abstracted so it can later be swapped for S3/GCS without touching callers.
"""
from __future__ import annotations

import mimetypes
import os
import shutil
import uuid
from pathlib import Path

from ..config import settings

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
VIDEO_EXTS = {".mp4", ".mov", ".avi", ".mkv", ".webm"}


class StorageService:
    def __init__(self, base_dir: str | None = None) -> None:
        self.base = Path(base_dir or settings.storage_dir)
        self.base.mkdir(parents=True, exist_ok=True)

    def _dir_for(self, owner_id: str) -> Path:
        d = self.base / owner_id
        d.mkdir(parents=True, exist_ok=True)
        return d

    def new_path(self, owner_id: str, filename: str) -> tuple[str, Path]:
        ext = Path(filename).suffix.lower()
        key = f"{uuid.uuid4().hex}{ext}"
        path = self._dir_for(owner_id) / key
        return key, path

    def save_bytes(self, owner_id: str, filename: str, data: bytes) -> Path:
        _, path = self.new_path(owner_id, filename)
        path.write_bytes(data)
        return path

    def save_stream(self, owner_id: str, filename: str, file_obj) -> Path:
        _, path = self.new_path(owner_id, filename)
        with path.open("wb") as out:
            shutil.copyfileobj(file_obj, out)
        return path

    def resolve(self, storage_path: str) -> Path:
        p = Path(storage_path)
        return p if p.is_absolute() else self.base / storage_path

    @staticmethod
    def guess_mime(filename: str) -> str:
        return mimetypes.guess_type(filename)[0] or "application/octet-stream"

    @staticmethod
    def is_image(filename: str) -> bool:
        return Path(filename).suffix.lower() in IMAGE_EXTS

    @staticmethod
    def is_video(filename: str) -> bool:
        return Path(filename).suffix.lower() in VIDEO_EXTS

    @staticmethod
    def is_supported(filename: str) -> bool:
        ext = Path(filename).suffix.lower()
        return ext in IMAGE_EXTS or ext in VIDEO_EXTS

    def delete(self, storage_path: str) -> None:
        path = self.resolve(storage_path)
        if path.exists():
            os.remove(path)


storage = StorageService()
