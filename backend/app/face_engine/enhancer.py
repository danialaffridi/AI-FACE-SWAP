"""Face enhancement / restoration.

Prefers GFPGAN when available; gracefully degrades to a high-quality classical
pipeline (detail-preserving denoise + CLAHE + unsharp + super-resolution upscale)
so the system always returns a result even without the heavy model weights.
"""
from __future__ import annotations

import logging
import os

import cv2
import numpy as np

from ..config import settings
from . import blending

logger = logging.getLogger("faceforge.enhancer")


class FaceEnhancer:
    def __init__(self) -> None:
        self._gfpgan = None
        self._tried = False

    def _ensure(self) -> None:
        if self._tried:
            return
        self._tried = True
        path = settings.enhancer_model_path
        if not settings.face_restore or not os.path.exists(path):
            logger.info("GFPGAN weights not found — using classical enhancement.")
            return
        try:
            from gfpgan import GFPGANer

            self._gfpgan = GFPGANer(
                model_path=path,
                upscale=2,
                arch="clean",
                channel_multiplier=2,
            )
            logger.info("GFPGAN restorer loaded.")
        except Exception as exc:  # pragma: no cover - optional dependency
            logger.warning("Could not load GFPGAN (%s); falling back.", exc)
            self._gfpgan = None

    def enhance(self, image: np.ndarray, upscale: int = 1) -> np.ndarray:
        """Restore and (optionally) upscale a frame/face crop."""
        self._ensure()

        if self._gfpgan is not None:
            try:
                _, _, restored = self._gfpgan.enhance(
                    image, has_aligned=False, only_center_face=False, paste_back=True
                )
                if restored is not None:
                    image = restored
            except Exception as exc:  # pragma: no cover
                logger.warning("GFPGAN enhance failed (%s); using classical.", exc)
                image = self._classical(image)
        else:
            image = self._classical(image)

        if upscale > 1:
            image = cv2.resize(
                image,
                (image.shape[1] * upscale, image.shape[0] * upscale),
                interpolation=cv2.INTER_LANCZOS4,
            )
            image = blending.unsharp_mask(image, amount=0.4)
        return image

    @staticmethod
    def _classical(image: np.ndarray) -> np.ndarray:
        """Artifact removal + skin correction + sharpening without ML weights."""
        # edge-preserving denoise removes swap artifacts while keeping detail
        den = cv2.fastNlMeansDenoisingColored(image, None, 3, 3, 7, 21)
        # local contrast / skin correction via CLAHE on the L channel
        lab = cv2.cvtColor(den, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        l = clahe.apply(l)
        den = cv2.cvtColor(cv2.merge((l, a, b)), cv2.COLOR_LAB2BGR)
        return blending.unsharp_mask(den, amount=0.5)


def resolution_target(name: str, height: int) -> int | None:
    """Map an export preset to a target height (None = keep source)."""
    return {
        "source": None,
        "720p": 720,
        "1080p": 1080,
        "2160p": 2160,
    }.get(name, None)
