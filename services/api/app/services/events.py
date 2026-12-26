import json
import logging

from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.database.mongo import Doc, serialize

log = logging.getLogger("post100.events")


def channel(organization_id: object) -> str:
    return f"events:{organization_id}"


def job_view(job: Doc) -> dict:
    hidden = {"activeKey", "idempotencyKey", "workerToken", "custom"}
    return serialize({k: v for k, v in job.items() if k not in hidden})


async def publish_job(redis: Redis, job: Doc) -> None:
    """Best effort: the UI also polls, so a lost event is not an error."""
    try:
        event = {"type": "job", "job": job_view(job)}
        await redis.publish(channel(job["organizationId"]), json.dumps(event, ensure_ascii=False))
    except RedisError:
        log.warning("could not publish job event", extra={"jobId": str(job["_id"])})
