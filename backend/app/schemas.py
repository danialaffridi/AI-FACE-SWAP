"""Pydantic schemas for request/response validation."""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .models import AssetKind, JobStatus, JobType


# ─── Auth / Users ─────────────────────────────────────────
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    full_name: str | None = None
    avatar_url: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: EmailStr
    full_name: str | None
    avatar_url: str | None
    plan: str
    is_active: bool
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ─── Media assets ─────────────────────────────────────────
class DetectedFace(BaseModel):
    index: int
    bbox: list[float]            # [x1, y1, x2, y2]
    det_score: float
    age: int | None = None
    gender: str | None = None
    landmarks: list[list[float]] | None = None
    thumbnail_url: str | None = None


class AssetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    kind: AssetKind
    filename: str
    mime_type: str
    size_bytes: int
    width: int | None
    height: int | None
    duration_seconds: float | None
    url: str | None = None
    faces: dict | None = None
    created_at: datetime


# ─── Projects ─────────────────────────────────────────────
class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str | None = None


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=160)
    description: str | None = None
    is_archived: bool | None = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str | None
    is_archived: bool
    created_at: datetime
    updated_at: datetime
    job_count: int = 0


# ─── Jobs / face swap ─────────────────────────────────────
class SwapOptions(BaseModel):
    enhance: bool = True
    restore_face: bool = True
    blend: float = Field(default=0.85, ge=0.0, le=1.0)
    upscale: int = Field(default=1, ge=1, le=4)
    output_resolution: str = "source"      # source | 720p | 1080p | 2160p
    preserve_expression: bool = True
    temporal_smoothing: bool = True
    similarity_threshold: float = Field(default=0.35, ge=0.0, le=1.0)


class JobCreate(BaseModel):
    type: JobType
    source_asset_id: str
    target_asset_id: str
    target_face_indices: list[int] = Field(default_factory=list)
    project_id: str | None = None
    options: SwapOptions = Field(default_factory=SwapOptions)


class JobLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    level: str
    message: str
    created_at: datetime


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    type: JobType
    status: JobStatus
    project_id: str | None
    source_asset_id: str
    target_asset_id: str
    output_asset_id: str | None
    target_face_indices: list[int] | None
    options: dict | None
    progress: float
    stage_message: str | None
    error: str | None
    quality_score: float | None
    confidence: float | None
    metrics: dict | None
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


class JobDetail(JobOut):
    logs: list[JobLogOut] = Field(default_factory=list)
    source: AssetOut | None = None
    target: AssetOut | None = None
    output: AssetOut | None = None
