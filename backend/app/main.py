"""FaceForge FastAPI application entrypoint."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import init_db
from .routers import auth, jobs, media, projects, users

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("faceforge")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting %s API", settings.app_name)
    await init_db()
    yield
    logger.info("Shutting down %s API", settings.app_name)


app = FastAPI(
    title=f"{settings.app_name} API",
    version="1.0.0",
    description="Production-grade AI face swap studio for images and video.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth.router, users.router, projects.router, media.router, jobs.router):
    app.include_router(r, prefix=settings.api_prefix)


@app.get("/")
async def root() -> dict:
    return {"name": settings.app_name, "status": "ok", "docs": "/docs"}


@app.get("/health")
async def health() -> dict:
    return {"status": "healthy"}
