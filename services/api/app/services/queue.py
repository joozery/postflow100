import asyncio
import logging

from bson import ObjectId

log = logging.getLogger("post100.queue")


async def enqueue(job_id: ObjectId, countdown: float = 0) -> None:
    """If the broker is down the job stays `queued` and the scheduler re-sends it."""
    from automation.workers.celery_app import celery_app

    try:
        await asyncio.to_thread(
            celery_app.send_task, "post100.run_job", args=[str(job_id)],
            countdown=countdown or None, retry=False,
        )
    except Exception:
        log.warning("could not enqueue job", exc_info=True, extra={"jobId": str(job_id)})
