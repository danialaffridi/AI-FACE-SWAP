"""Quality scoring & confidence metrics for swap validation."""
from __future__ import annotations

import cv2
import numpy as np

from .detector import Face, FaceDetector


def sharpness(image: np.ndarray) -> float:
    """Variance of Laplacian — higher means sharper."""
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def identity_confidence(
    detector: FaceDetector, source_face: Face, result_crop: np.ndarray
) -> float:
    """How well the result face matches the intended source identity (0..1)."""
    out_face = detector.best_face(result_crop)
    if out_face is None:
        return 0.0
    sim = detector.similarity(source_face, out_face)
    # cosine sim is roughly -1..1; map to 0..1
    return max(0.0, min(1.0, (sim + 1) / 2))


def compute_quality(
    detector: FaceDetector,
    source_face: Face,
    original: np.ndarray,
    result: np.ndarray,
    bbox: list[float],
) -> dict:
    """Aggregate a 0..100 quality score plus component confidence metrics."""
    x1, y1, x2, y2 = [int(v) for v in bbox]
    x1, y1 = max(0, x1), max(0, y1)
    x2, y2 = min(result.shape[1], x2), min(result.shape[0], y2)
    crop = result[y1:y2, x1:x2] if (x2 > x1 and y2 > y1) else result

    sharp = sharpness(crop)
    sharp_norm = min(1.0, sharp / 250.0)  # ~250 var ≈ crisp face

    identity = identity_confidence(detector, source_face, crop)

    # color consistency between result face and surrounding region
    color_sim = _color_consistency(original, result, bbox)

    score = 100.0 * (0.5 * identity + 0.3 * sharp_norm + 0.2 * color_sim)
    return {
        "quality_score": round(score, 2),
        "confidence": round(identity, 4),
        "metrics": {
            "identity_similarity": round(identity, 4),
            "sharpness": round(sharp, 2),
            "sharpness_norm": round(sharp_norm, 4),
            "color_consistency": round(color_sim, 4),
        },
    }


def _color_consistency(
    original: np.ndarray, result: np.ndarray, bbox: list[float]
) -> float:
    x1, y1, x2, y2 = [int(v) for v in bbox]
    x1, y1 = max(0, x1), max(0, y1)
    x2, y2 = min(result.shape[1], x2), min(result.shape[0], y2)
    if x2 <= x1 or y2 <= y1:
        return 0.5
    o = cv2.cvtColor(original[y1:y2, x1:x2], cv2.COLOR_BGR2LAB).astype(np.float32)
    r = cv2.cvtColor(result[y1:y2, x1:x2], cv2.COLOR_BGR2LAB).astype(np.float32)
    diff = np.abs(o.mean(axis=(0, 1)) - r.mean(axis=(0, 1))).mean()
    return float(max(0.0, 1.0 - diff / 60.0))
