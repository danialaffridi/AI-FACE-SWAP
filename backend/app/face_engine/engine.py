"""High-level face swap engine orchestrating detection, swap, enhance & render."""
from __future__ import annotations

import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Callable

import cv2
import numpy as np

from .detector import Face, FaceDetector
from .enhancer import FaceEnhancer, resolution_target
from .quality import compute_quality
from .swapper import FaceSwapper

logger = logging.getLogger("faceforge.engine")

ProgressCb = Callable[[float, str], None]


@dataclass
class SwapResult:
    output_path: str
    width: int
    height: int
    duration: float | None
    quality_score: float
    confidence: float
    metrics: dict


class FaceSwapEngine:
    def __init__(self) -> None:
        self.detector = FaceDetector()
        self.swapper = FaceSwapper()
        self.enhancer = FaceEnhancer()

    # ─── Detection (used by API to list faces) ────────────
    def detect_image(self, path: str) -> list[Face]:
        image = cv2.imread(path)
        if image is None:
            raise ValueError(f"Could not read image: {path}")
        return self.detector.detect(image)

    def detect_video_first_frame(self, path: str) -> tuple[list[Face], np.ndarray]:
        cap = cv2.VideoCapture(path)
        ok, frame = cap.read()
        cap.release()
        if not ok:
            raise ValueError(f"Could not read video: {path}")
        return self.detector.detect(frame), frame

    # ─── Source face loading ──────────────────────────────
    def load_source_face(self, source_path: str) -> Face:
        img = cv2.imread(source_path)
        if img is None:
            raise ValueError(f"Could not read source image: {source_path}")
        face = self.detector.best_face(img)
        if face is None:
            raise ValueError("No face detected in the source image.")
        return face

    def _select_targets(
        self, faces: list[Face], indices: list[int] | None
    ) -> list[Face]:
        if not indices:
            return faces
        chosen = [f for f in faces if f.index in set(indices)]
        return chosen or faces

    # ─── Image pipeline ───────────────────────────────────
    def swap_image(
        self,
        source_path: str,
        target_path: str,
        output_path: str,
        face_indices: list[int] | None = None,
        options: dict | None = None,
        progress: ProgressCb | None = None,
    ) -> SwapResult:
        opts = options or {}
        _p = progress or (lambda *_: None)

        _p(5, "Loading source face")
        source_face = self.load_source_face(source_path)

        _p(15, "Reading target image")
        frame = cv2.imread(target_path)
        if frame is None:
            raise ValueError(f"Could not read target image: {target_path}")
        original = frame.copy()

        _p(30, "Detecting faces")
        faces = self.detector.detect(frame)
        if not faces:
            raise ValueError("No faces detected in the target image.")
        targets = self._select_targets(faces, face_indices)

        blend = float(opts.get("blend", 0.92))
        total = len(targets)
        for i, tf in enumerate(targets):
            _p(30 + 40 * (i / max(1, total)), f"Swapping face {i + 1}/{total}")
            frame = self.swapper.swap(frame, tf, source_face, blend=blend)

        if opts.get("enhance", True):
            _p(78, "Enhancing & restoring")
            frame = self.enhancer.enhance(
                frame, faces=targets, upscale=int(opts.get("upscale", 1))
            )

        frame = self._apply_resolution(frame, opts.get("output_resolution", "source"))

        _p(92, "Validating quality")
        q = compute_quality(self.detector, source_face, original, frame,
                            targets[0].bbox if targets else faces[0].bbox)

        _p(97, "Writing output")
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(output_path, frame, [cv2.IMWRITE_JPEG_QUALITY, 98])
        _p(100, "Completed")

        h, w = frame.shape[:2]
        return SwapResult(
            output_path=output_path,
            width=w,
            height=h,
            duration=None,
            quality_score=q["quality_score"],
            confidence=q["confidence"],
            metrics=q["metrics"],
        )

    # ─── Video pipeline ───────────────────────────────────
    def swap_video(
        self,
        source_path: str,
        target_path: str,
        output_path: str,
        face_indices: list[int] | None = None,
        options: dict | None = None,
        progress: ProgressCb | None = None,
    ) -> SwapResult:
        from .video import VideoFaceSwapper

        vsw = VideoFaceSwapper(self)
        return vsw.process(
            source_path,
            target_path,
            output_path,
            face_indices=face_indices,
            options=options or {},
            progress=progress or (lambda *_: None),
        )

    # ─── Helpers ──────────────────────────────────────────
    def _apply_resolution(self, frame: np.ndarray, preset: str) -> np.ndarray:
        h, w = frame.shape[:2]
        target_h = resolution_target(preset, h)
        if target_h and target_h != h:
            scale = target_h / h
            frame = cv2.resize(
                frame, (int(w * scale), target_h), interpolation=cv2.INTER_LANCZOS4
            )
        return frame


@lru_cache
def get_engine() -> FaceSwapEngine:
    return FaceSwapEngine()
