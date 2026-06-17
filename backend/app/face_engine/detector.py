"""Face detection + embedding extraction backed by InsightFace."""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any

import numpy as np

from ..config import settings

logger = logging.getLogger("faceforge.detector")


@dataclass
class Face:
    """Normalized representation of a detected face."""

    index: int
    bbox: list[float]
    det_score: float
    kps: np.ndarray | None = None
    embedding: np.ndarray | None = None
    normed_embedding: np.ndarray | None = None
    age: int | None = None
    gender: str | None = None
    raw: Any = field(default=None, repr=False)

    def to_dict(self) -> dict:
        return {
            "index": self.index,
            "bbox": [float(x) for x in self.bbox],
            "det_score": float(self.det_score),
            "age": self.age,
            "gender": self.gender,
            "landmarks": self.kps.tolist() if self.kps is not None else None,
        }


class FaceDetector:
    """Wraps InsightFace's FaceAnalysis with lazy initialization."""

    def __init__(self) -> None:
        self._app = None

    def _ensure(self) -> None:
        if self._app is not None:
            return
        import os

        from insightface.app import FaceAnalysis

        os.makedirs(settings.insightface_root, exist_ok=True)
        logger.info(
            "Loading InsightFace model '%s' (root=%s)",
            settings.insightface_model,
            settings.insightface_root,
        )
        # Only load detection + recognition to cut memory use (~500MB saved).
        # Swapping needs the 5-point keypoints (detection) and the identity
        # embedding (recognition); landmarks/genderage aren't required.
        app = FaceAnalysis(
            name=settings.insightface_model,
            root=settings.insightface_root,
            providers=settings.onnx_provider_list,
            allowed_modules=["detection", "recognition"],
        )
        app.prepare(ctx_id=0, det_size=(settings.det_size, settings.det_size))
        self._app = app

    def detect(self, image: np.ndarray) -> list[Face]:
        """Detect faces in a BGR image; returns faces sorted left→right."""
        self._ensure()
        raw_faces = self._app.get(image)
        raw_faces = sorted(raw_faces, key=lambda f: f.bbox[0])

        faces: list[Face] = []
        for i, f in enumerate(raw_faces):
            gender = None
            if getattr(f, "gender", None) is not None:
                gender = "male" if int(f.gender) == 1 else "female"
            faces.append(
                Face(
                    index=i,
                    bbox=[float(x) for x in f.bbox],
                    det_score=float(getattr(f, "det_score", 0.0)),
                    kps=getattr(f, "kps", None),
                    embedding=getattr(f, "embedding", None),
                    normed_embedding=getattr(f, "normed_embedding", None),
                    age=int(f.age) if getattr(f, "age", None) is not None else None,
                    gender=gender,
                    raw=f,
                )
            )
        return faces

    def best_face(self, image: np.ndarray) -> Face | None:
        faces = self.detect(image)
        if not faces:
            return None
        return max(faces, key=lambda f: f.det_score)

    @staticmethod
    def similarity(a: Face, b: Face) -> float:
        """Cosine similarity between two faces' normed embeddings."""
        ea = a.normed_embedding if a.normed_embedding is not None else a.embedding
        eb = b.normed_embedding if b.normed_embedding is not None else b.embedding
        if ea is None or eb is None:
            return 0.0
        ea = ea / (np.linalg.norm(ea) + 1e-8)
        eb = eb / (np.linalg.norm(eb) + 1e-8)
        return float(np.dot(ea, eb))
