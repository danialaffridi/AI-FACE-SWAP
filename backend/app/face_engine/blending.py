"""Color/edge blending utilities for seamless, natural-looking swaps."""
from __future__ import annotations

import cv2
import numpy as np


def color_transfer(source: np.ndarray, target: np.ndarray) -> np.ndarray:
    """Match the color statistics of `source` to `target` in LAB space.

    Used to adapt the swapped face's skin tone/lighting to the destination.
    """
    src = cv2.cvtColor(source, cv2.COLOR_BGR2LAB).astype(np.float32)
    tgt = cv2.cvtColor(target, cv2.COLOR_BGR2LAB).astype(np.float32)

    for c in range(3):
        s_mean, s_std = src[..., c].mean(), src[..., c].std() + 1e-6
        t_mean, t_std = tgt[..., c].mean(), tgt[..., c].std() + 1e-6
        src[..., c] = (src[..., c] - s_mean) * (t_std / s_std) + t_mean

    src = np.clip(src, 0, 255).astype(np.uint8)
    return cv2.cvtColor(src, cv2.COLOR_LAB2BGR)


def feathered_mask(shape: tuple[int, int], bbox: list[float], feather: float = 0.18) -> np.ndarray:
    """Build a soft elliptical mask within a bbox for smooth edge blending."""
    h, w = shape
    mask = np.zeros((h, w), dtype=np.float32)
    x1, y1, x2, y2 = [int(v) for v in bbox]
    cx, cy = (x1 + x2) // 2, (y1 + y2) // 2
    ax, ay = max(1, (x2 - x1) // 2), max(1, (y2 - y1) // 2)
    cv2.ellipse(mask, (cx, cy), (ax, ay), 0, 0, 360, 1.0, -1)
    k = int(max(ax, ay) * feather) | 1
    mask = cv2.GaussianBlur(mask, (k, k), 0)
    return mask


def seamless_merge(
    swapped: np.ndarray,
    original: np.ndarray,
    bbox: list[float],
    blend: float = 0.85,
) -> np.ndarray:
    """Blend the swapped result back into the original using a feathered mask."""
    mask = feathered_mask(original.shape[:2], bbox)[..., None]
    mask = mask * float(blend)
    out = swapped.astype(np.float32) * mask + original.astype(np.float32) * (1 - mask)
    return np.clip(out, 0, 255).astype(np.uint8)


def poisson_blend(
    swapped: np.ndarray, original: np.ndarray, bbox: list[float]
) -> np.ndarray:
    """Optional Poisson (seamless clone) blend for tricky lighting cases."""
    x1, y1, x2, y2 = [int(v) for v in bbox]
    cx, cy = (x1 + x2) // 2, (y1 + y2) // 2
    mask = np.zeros(original.shape[:2], dtype=np.uint8)
    ax, ay = max(1, (x2 - x1) // 2), max(1, (y2 - y1) // 2)
    cv2.ellipse(mask, (cx, cy), (ax, ay), 0, 0, 360, 255, -1)
    try:
        return cv2.seamlessClone(
            swapped, original, mask, (cx, cy), cv2.NORMAL_CLONE
        )
    except cv2.error:
        return swapped


def unsharp_mask(image: np.ndarray, amount: float = 0.6) -> np.ndarray:
    """Mild sharpening to improve perceived resolution."""
    blurred = cv2.GaussianBlur(image, (0, 0), 2.0)
    return cv2.addWeighted(image, 1 + amount, blurred, -amount, 0)
