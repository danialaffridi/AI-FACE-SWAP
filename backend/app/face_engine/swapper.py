"""Face swap model wrapper around InsightFace's inswapper (ONNX).

Memory-optimized loader: insightface's default ``get_model`` loads the 530MB
ONNX file twice (once via ``onnx.load`` to read the ``emap`` initializer, once
to build the inference session), which peaks at well over 1.5GB and triggers
"Arena alloc failed" on low-RAM machines. We instead cache ``emap`` to a small
``.npy`` once, then build only a memory-light inference session at runtime
(CPU arena + memory pattern disabled), cutting peak memory by ~1GB.
"""
from __future__ import annotations

import logging
import os

import numpy as np

from ..config import settings
from . import blending
from .detector import Face

logger = logging.getLogger("faceforge.swapper")


def _emap_cache_path(model_path: str) -> str:
    return model_path + ".emap.npy"


def _build_session(model_path: str):
    """Create a low-memory ONNX Runtime session for the swapper model."""
    import onnxruntime

    so = onnxruntime.SessionOptions()
    # The CPU arena pre-allocates a large contiguous block up front — exactly
    # what fails on this machine. Disabling it makes allocation on-demand.
    so.enable_cpu_mem_arena = False
    so.enable_mem_pattern = False
    so.graph_optimization_level = onnxruntime.GraphOptimizationLevel.ORT_ENABLE_ALL
    cores = os.cpu_count() or 2
    so.intra_op_num_threads = max(1, cores // 2)
    return onnxruntime.InferenceSession(
        model_path, sess_options=so, providers=settings.onnx_provider_list
    )


def _load_emap(model_path: str) -> np.ndarray:
    """Return the inswapper emap, extracting + caching it on first use."""
    cache = _emap_cache_path(model_path)
    if os.path.exists(cache):
        return np.load(cache)

    logger.info("Extracting emap from swapper model (one-time)...")
    import onnx
    from onnx import numpy_helper

    model = onnx.load(model_path)
    emap = numpy_helper.to_array(model.graph.initializer[-1]).copy()
    del model
    try:
        np.save(cache, emap)
        logger.info("Cached emap to %s", cache)
    except OSError as exc:  # pragma: no cover - best effort cache
        logger.warning("Could not cache emap: %s", exc)
    return emap


def _build_inswapper(model_path: str):
    """Construct an INSwapper without insightface's heavy double-load."""
    from insightface.model_zoo.inswapper import INSwapper

    session = _build_session(model_path)
    emap = _load_emap(model_path)

    swapper = INSwapper.__new__(INSwapper)
    swapper.model_file = model_path
    swapper.session = session
    swapper.emap = emap
    swapper.input_mean = 0.0
    swapper.input_std = 255.0

    inputs = session.get_inputs()
    swapper.input_names = [inp.name for inp in inputs]
    swapper.output_names = [out.name for out in session.get_outputs()]
    input_shape = inputs[0].shape
    swapper.input_shape = input_shape
    swapper.input_size = tuple(input_shape[2:4][::-1])
    return swapper


class FaceSwapper:
    """Loads the inswapper_128 ONNX model and applies identity swaps."""

    def __init__(self) -> None:
        self._model = None

    def _ensure(self) -> None:
        if self._model is not None:
            return
        path = settings.swapper_model_path
        if not os.path.exists(path):
            raise FileNotFoundError(
                f"Swapper model not found at '{path}'. "
                "Download inswapper_128.onnx into the models/ directory."
            )

        logger.info("Loading swapper model from %s (low-memory mode)", path)
        try:
            self._model = _build_inswapper(path)
        except Exception as exc:  # noqa: BLE001 - fall back to stock loader
            logger.warning(
                "Low-memory swapper load failed (%s); using default loader", exc
            )
            import insightface

            self._model = insightface.model_zoo.get_model(
                path, providers=settings.onnx_provider_list
            )

    def swap(
        self,
        frame: np.ndarray,
        target_face: Face,
        source_face: Face,
        blend: float = 0.85,
        adapt_color: bool = True,
    ) -> np.ndarray:
        """Swap `source_face` identity onto `target_face` location in `frame`."""
        self._ensure()
        result = self._model.get(
            frame, target_face.raw, source_face.raw, paste_back=True
        )

        if adapt_color:
            x1, y1, x2, y2 = [int(v) for v in target_face.bbox]
            x1, y1 = max(0, x1), max(0, y1)
            x2 = min(frame.shape[1], x2)
            y2 = min(frame.shape[0], y2)
            if x2 > x1 and y2 > y1:
                patch = result[y1:y2, x1:x2]
                ref = frame[y1:y2, x1:x2]
                if patch.size and ref.size:
                    result[y1:y2, x1:x2] = blending.color_transfer(patch, ref)

        if blend < 1.0:
            result = blending.seamless_merge(result, frame, target_face.bbox, blend)
        return result
