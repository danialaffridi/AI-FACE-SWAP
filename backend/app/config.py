"""Application configuration loaded from environment variables."""
from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    # App
    app_name: str = "FaceForge"
    environment: str = "development"
    api_prefix: str = "/api/v1"

    # Database — defaults to local SQLite so the app runs without Docker.
    # docker-compose overrides this with a PostgreSQL URL.
    database_url: str = "sqlite+aiosqlite:///./faceforge.db"

    # Redis / queue (optional). When unreachable the API falls back to an
    # in-process background runner so jobs still execute without Docker.
    redis_url: str = "redis://localhost:6379/0"
    queue_name: str = "faceforge:jobs"

    # Auth
    jwt_secret: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7

    # Storage
    storage_dir: str = "./storage"
    max_upload_mb: int = 512

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # AI engine
    insightface_model: str = "buffalo_l"
    insightface_root: str = "./models/insightface"  # where detection packs download
    swapper_model_path: str = "./models/inswapper_128.onnx"
    enhancer_model_path: str = "./models/GFPGANv1.4.pth"
    onnx_providers: str = "CPUExecutionProvider"
    det_size: int = 640
    face_restore: bool = True

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def onnx_provider_list(self) -> list[str]:
        return [p.strip() for p in self.onnx_providers.split(",") if p.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
