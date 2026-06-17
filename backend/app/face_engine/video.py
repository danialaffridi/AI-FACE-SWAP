"""Video face-swap pipeline with tracking and temporal consistency.

Strategy:
  1. Probe the source video for fps/size/audio with ffmpeg.
  2. Decode frame-by-frame; detect faces per frame.
  3. Match the chosen target identity across frames via embedding similarity
     (so the *same* person is swapped even as faces move / others appear).
  4. Smooth bounding boxes across frames (EMA) to kill jitter/flicker.
  5. Swap + enhance, write frames, then mux original audio back with ffmpeg.
"""
from __future__ import annotations

import logging
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Callable

import cv2
import numpy as np

from .detector import Face
from .engine import SwapResult
from .quality import compute_quality

logger = logging.getLogger("faceforge.video")

ProgressCb = Callable[[float, str], None]


def _ffmpeg_bin() -> str:
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:  # pragma: no cover
        return shutil.which("ffmpeg") or "ffmpeg"


class FaceTrack:
    """An exponentially-smoothed track for one identity being swapped."""

    def __init__(self, ref_embedding: np.ndarray, alpha: float = 0.6) -> None:
        self.ref = ref_embedding
        self.alpha = alpha
        self.bbox: list[float] | None = None

    def update_bbox(self, bbox: list[float]) -> list[float]:
        if self.bbox is None:
            self.bbox = list(bbox)
        else:
            a = self.alpha
            self.bbox = [a * n + (1 - a) * o for n, o in zip(bbox, self.bbox)]
        return self.bbox


class VideoFaceSwapper:
    def __init__(self, engine) -> None:
        self.engine = engine

    def process(
        self,
        source_path: str,
        target_path: str,
        output_path: str,
        face_indices: list[int] | None,
        options: dict,
        progress: ProgressCb,
    ) -> SwapResult:
        det = self.engine.detector

        progress(3, "Loading source face")
        source_face = self.engine.load_source_face(source_path)

        progress(6, "Probing video")
        cap = cv2.VideoCapture(target_path)
        if not cap.isOpened():
            raise ValueError(f"Could not open video: {target_path}")
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0

        # establish identities to track from the first frame containing faces
        ref_faces = self._bootstrap_tracks(cap, face_indices)
        tracks = [FaceTrack(f.normed_embedding if f.normed_embedding is not None
                            else f.embedding) for f in ref_faces if
                  (f.normed_embedding is not None or f.embedding is not None)]
        sim_threshold = float(options.get("similarity_threshold", 0.35))
        smoothing = bool(options.get("temporal_smoothing", True))
        blend = float(options.get("blend", 0.92))
        enhance = bool(options.get("enhance", True))

        tmpdir = Path(tempfile.mkdtemp(prefix="faceforge_"))
        silent_path = tmpdir / "silent.mp4"
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(str(silent_path), fourcc, fps, (width, height))

        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
        idx = 0
        sample_original = None
        sample_result = None
        sample_bbox = None

        while True:
            ok, frame = cap.read()
            if not ok:
                break
            original = frame
            faces = det.detect(frame)
            frame, swapped = self._swap_tracked(
                frame, faces, tracks, source_face, sim_threshold, smoothing, blend
            )
            if enhance and swapped:
                # gentle, face-local restoration only on the swapped faces
                frame = self.engine.enhancer.enhance(frame, faces=swapped, upscale=1)

            writer.write(frame)

            if sample_result is None and faces:
                sample_original = original.copy()
                sample_result = frame.copy()
                sample_bbox = faces[0].bbox

            idx += 1
            if total_frames:
                pct = 8 + 80 * (idx / total_frames)
                if idx % 5 == 0 or idx == total_frames:
                    progress(min(88, pct), f"Rendering frame {idx}/{total_frames}")
            elif idx % 25 == 0:
                progress(50, f"Rendering frame {idx}")

        cap.release()
        writer.release()

        progress(90, "Muxing audio")
        final = self._mux_audio(silent_path, target_path, output_path)

        progress(96, "Validating quality")
        if sample_result is not None:
            q = compute_quality(det, source_face, sample_original, sample_result,
                                sample_bbox)
        else:
            q = {"quality_score": 0.0, "confidence": 0.0, "metrics": {}}

        shutil.rmtree(tmpdir, ignore_errors=True)
        progress(100, "Completed")

        duration = (total_frames / fps) if total_frames else None
        return SwapResult(
            output_path=str(final),
            width=width,
            height=height,
            duration=duration,
            quality_score=q["quality_score"],
            confidence=q["confidence"],
            metrics=q["metrics"],
        )

    # ─── internals ────────────────────────────────────────
    def _bootstrap_tracks(
        self, cap: cv2.VideoCapture, face_indices: list[int] | None
    ) -> list[Face]:
        det = self.engine.detector
        ref_faces: list[Face] = []
        probe = 0
        while probe < 30:  # search up to 30 frames for a clean detection
            ok, frame = cap.read()
            if not ok:
                break
            faces = det.detect(frame)
            if faces:
                if face_indices:
                    ref_faces = [f for f in faces if f.index in set(face_indices)]
                ref_faces = ref_faces or faces
                break
            probe += 1
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
        return ref_faces

    def _swap_tracked(
        self,
        frame: np.ndarray,
        faces: list[Face],
        tracks: list[FaceTrack],
        source_face: Face,
        sim_threshold: float,
        smoothing: bool,
        blend: float,
    ) -> tuple[np.ndarray, list[Face]]:
        if not faces:
            return frame, []

        swapped: list[Face] = []
        # if no identity reference, swap all faces
        if not tracks:
            for f in faces:
                frame = self.engine.swapper.swap(frame, f, source_face, blend=blend)
                swapped.append(f)
            return frame, swapped

        for track in tracks:
            best, best_sim = None, -1.0
            for f in faces:
                emb = f.normed_embedding if f.normed_embedding is not None else f.embedding
                if emb is None:
                    continue
                sim = float(np.dot(_norm(track.ref), _norm(emb)))
                if sim > best_sim:
                    best, best_sim = f, sim
            if best is not None and best_sim >= sim_threshold:
                if smoothing:
                    best.bbox = track.update_bbox(best.bbox)
                # update reference slowly to handle pose/lighting drift
                emb = best.normed_embedding if best.normed_embedding is not None else best.embedding
                if emb is not None:
                    track.ref = 0.9 * track.ref + 0.1 * emb
                frame = self.engine.swapper.swap(frame, best, source_face, blend=blend)
                swapped.append(best)
        return frame, swapped

    def _mux_audio(self, silent: Path, original: str, output_path: str) -> Path:
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        ffmpeg = _ffmpeg_bin()
        cmd = [
            ffmpeg, "-y",
            "-i", str(silent),
            "-i", str(original),
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18",
            "-preset", "medium",
            "-map", "0:v:0", "-map", "1:a:0?",
            "-c:a", "aac", "-shortest",
            str(out),
        ]
        try:
            subprocess.run(cmd, check=True, capture_output=True)
        except subprocess.CalledProcessError as exc:  # pragma: no cover
            logger.warning("Audio mux failed (%s); re-encoding video only.", exc)
            subprocess.run(
                [ffmpeg, "-y", "-i", str(silent), "-c:v", "libx264",
                 "-pix_fmt", "yuv420p", "-crf", "18", str(out)],
                check=True, capture_output=True,
            )
        return out


def _norm(v: np.ndarray) -> np.ndarray:
    return v / (np.linalg.norm(v) + 1e-8)
