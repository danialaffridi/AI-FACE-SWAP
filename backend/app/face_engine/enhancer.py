"""Face enhancement / restoration.

Prefers GFPGAN when available for true face restoration. Without the heavy
weights it falls back to a *gentle, face-local* touch-up (subtle detail +
mild seam smoothing) instead of global denoise/CLAHE, which previously made
skin look plastic/"cartoonish". The background is never altered.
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
            logger.info("GFPGAN weights not found — using gentle face touch-up.")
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

    def enhance(
        self,
        image: np.ndarray,
        faces: list | None = None,
        upscale: int = 1,
    ) -> np.ndarray:
        """Restore the swapped face(s). `faces` are the target Face objects so
        the touch-up stays local; if None the whole image is treated gently."""
        self._ensure()

        if self._gfpgan is not None:
            try:
                _, _, restored = self._gfpgan.enhance(
                    image, has_aligned=False, only_center_face=False, paste_back=True
                )
                if restored is not None:
                    image = restored
            except Exception as exc:  # pragma: no cover
                logger.warning("GFPGAN enhance failed (%s); using gentle touch-up.", exc)
                image = self._gentle(image, faces)
        else:
            image = self._gentle(image, faces)

        if upscale > 1:
            image = cv2.resize(
                image,
                (image.shape[1] * upscale, image.shape[0] * upscale),
                interpolation=cv2.INTER_LANCZOS4,
            )
            image = blending.unsharp_mask(image, amount=0.25)
        return image

    # ── gentle, realistic, face-local touch-up (no ML weights) ──────────
    def _gentle(self, image: np.ndarray, faces: list | None) -> np.ndarray:
        bboxes = []
        if faces:
            for f in faces:
                bb = getattr(f, "bbox", f)
                bboxes.append([float(v) for v in bb])
        if not bboxes:
            # No face info: apply a barely-there sharpen to the whole frame.
            return blending.unsharp_mask(image, amount=0.18)

        out = image
        h, w = image.shape[:2]
        for x1, y1, x2, y2 in bboxes:
            pad_x = (x2 - x1) * 0.15
            pad_y = (y2 - y1) * 0.15
            ix1, iy1 = max(0, int(x1 - pad_x)), max(0, int(y1 - pad_y))
            ix2, iy2 = min(w, int(x2 + pad_x)), min(h, int(y2 + pad_y))
            if ix2 <= ix1 or iy2 <= iy1:
                continue
            crop = out[iy1:iy2, ix1:ix2]
            touched = self._touch_face(crop)
            # feather the touched crop back so edges stay seamless
            ch, cw = crop.shape[:2]
            mask = np.zeros((ch, cw), dtype=np.float32)
            cv2.ellipse(
                mask,
                (cw // 2, ch // 2),
                (max(1, int(cw * 0.46)), max(1, int(ch * 0.46))),
                0, 0, 360, 1.0, -1,
            )
            k = (int(max(cw, ch) * 0.12) | 1)
            mask = cv2.GaussianBlur(mask, (k, k), 0)[..., None]
            blended = touched.astype(np.float32) * mask + crop.astype(np.float32) * (1 - mask)
            out[iy1:iy2, ix1:ix2] = np.clip(blended, 0, 255).astype(np.uint8)
        return out

    @staticmethod
    def _touch_face(crop: np.ndarray) -> np.ndarray:
        """Light, natural restoration of a single face crop.

        Keeps skin texture (no heavy denoise). Smooths swap seams subtly with a
        small-radius bilateral filter, then restores micro-detail with a mild
        unsharp so the result looks sharp but real — not plastic.
        """
        smoothed = cv2.bilateralFilter(crop, d=5, sigmaColor=25, sigmaSpace=25)
        # mix mostly the original to preserve texture, a little smoothing
        base = cv2.addWeighted(crop, 0.6, smoothed, 0.4, 0)
        return blending.unsharp_mask(base, amount=0.35)


def resolution_target(name: str, height: int) -> int | None:
    """Map an export preset to a target height (None = keep source)."""
    return {
        "source": None,
        "720p": 720,
        "1080p": 1080,
        "2160p": 2160,
    }.get(name, None)
