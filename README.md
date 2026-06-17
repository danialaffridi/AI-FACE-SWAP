# FaceForge — AI Face Swap Studio

A production-grade, enterprise-styled platform for highly realistic face swapping on
**images and videos**. Built with Next.js 15, FastAPI, PostgreSQL, Redis, and a GPU-ready
AI pipeline powered by InsightFace + ONNX Runtime + OpenCV + MediaPipe + FFmpeg.

> Clean, minimalist, Linear/Stripe-inspired UI. No neon, no glassmorphism, no gimmicks.

---

## ✨ Features

- **Image face swap** — upload a source face, detect all faces in the target, pick the exact face, swap, and download HD.
- **Video face swap** — frame-by-frame detection + tracking, temporal consistency, no flicker, HD export.
- **Multi-face support** — detect, select, and replace multiple faces independently.
- **Face enhancement** — restoration, artifact removal, upscaling, skin correction, sharpening (GFPGAN/CodeFormer-ready).
- **Professional processing** — head-pose matching, expression preservation, lighting/skin-tone blending, quality scoring.
- **Auth & profiles** — JWT auth, user profiles, saved projects, processing history.
- **Batch processing & queue** — Redis-backed async workers with real-time progress.
- **Multiple export resolutions**, drag-and-drop uploads, before/after comparison, timeline preview.

## 🧱 Architecture

```
┌──────────────┐      REST / SSE      ┌──────────────┐      enqueue       ┌──────────────┐
│  Next.js 15  │ ───────────────────▶ │   FastAPI    │ ─────────────────▶ │ Redis Queue  │
│  (frontend)  │ ◀─── progress ────── │   (API)      │                    └──────┬───────┘
└──────────────┘                      └──────┬───────┘                           │
                                             │                                   ▼
                                       ┌─────▼──────┐                    ┌───────────────┐
                                       │ PostgreSQL │                    │  AI Worker     │
                                       │ (metadata) │                    │ InsightFace +  │
                                       └────────────┘                    │ ONNX + FFmpeg  │
                                                                         └───────────────┘
```

## 📂 Project structure

```
face-swap-ai/
├── docker-compose.yml          # Full stack orchestration
├── .env.example                # Root env template
├── backend/                    # FastAPI + AI pipeline
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models.py           # SQLAlchemy models
│   │   ├── schemas.py          # Pydantic schemas
│   │   ├── security.py         # JWT / hashing
│   │   ├── deps.py
│   │   ├── queue.py            # Redis / RQ
│   │   ├── routers/            # auth, users, projects, media, faceswap, jobs
│   │   ├── services/           # storage, jobs orchestration
│   │   ├── face_engine/        # detection, swap, enhance, video, quality
│   │   └── worker.py           # background worker entrypoint
│   ├── requirements.txt
│   └── Dockerfile
└── frontend/                   # Next.js 15 (App Router)
    ├── app/                    # landing, dashboard, editor, history, auth
    ├── components/             # reusable UI + feature components
    ├── lib/                    # api client, auth, hooks, utils
    ├── package.json
    └── Dockerfile
```

## 🚀 Quick start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend → http://localhost:3000
- API docs → http://localhost:8000/docs

On first boot the worker downloads InsightFace models (`buffalo_l`) and the
`inswapper_128.onnx` swap model. To run with real models, place `inswapper_128.onnx`
in `backend/models/` (see `backend/models/README.md`).

## 🧪 Local dev (without Docker)

**Backend**
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# in a second shell, start the worker:
python -m app.worker
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

## ⚙️ GPU acceleration

Set `ONNX_PROVIDERS=CUDAExecutionProvider,CPUExecutionProvider` and use a CUDA base image.
The engine auto-falls back to CPU when CUDA is unavailable.

## 🔐 Responsible use

This software is intended for consented, lawful creative and research use. Do not use it to
impersonate, defame, or deceive. You are responsible for complying with all applicable laws.

## 📄 License

MIT
