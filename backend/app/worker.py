"""RQ worker entrypoint: `python -m app.worker`."""
from __future__ import annotations

import logging

from rq import SimpleWorker

from .config import settings
from .queue import get_queue, get_redis

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("faceforge.worker")


def main() -> None:
    queue = get_queue()
    logger.info("FaceForge worker listening on queue '%s'", settings.queue_name)
    # SimpleWorker runs jobs in-process (no fork) — friendlier for CUDA/ONNX.
    worker = SimpleWorker([queue], connection=get_redis())
    worker.work(with_scheduler=True)


if __name__ == "__main__":
    main()
