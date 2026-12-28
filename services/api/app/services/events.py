import json
import logging

from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.database.mongo import Doc, serialize

log = logging.getLogger("post100.events")


def channel(organization_id: object) -> str:
    return f"events:{organization_id}"


def must_check_by_hand(job: Doc) -> bool:
    """Unverified, on a website where not finding the listing proves nothing: a retry only looks
    again, and a person decides whether to post it once more."""
    from automation.adapters.base import Capability
    from automation.adapters.registry import get_adapter

    adapter = get_adapter(job.get("websiteKey") or "")
    return bool(job.get("errorCode") == "SUBMISSION_UNCERTAIN" and adapter
                and Capability.VERIFY not in adapter.capabilities)


def awaits_approval(job: Doc) -> bool:
    """Sent to a website that shows listings only after its own staff approved them."""
    from automation.adapters.registry import get_adapter

    recipe = getattr(get_adapter(job.get("websiteKey") or ""), "recipe", None)
    return bool(job.get("errorCode") == "SUBMISSION_UNCERTAIN"
                and getattr(recipe, "moderated", False))


def job_view(job: Doc) -> dict:
    hidden = {"activeKey", "idempotencyKey", "workerToken", "custom", "challengeAnswer"}
    view = serialize({k: v for k, v in job.items() if k not in hidden})
    return {**view, "mustCheckByHand": must_check_by_hand(job),
            "awaitsApproval": awaits_approval(job)}


async def publish_job(redis: Redis, job: Doc) -> None:
    """Best effort: the UI also polls, so a lost event is not an error."""
    try:
        # The CAPTCHA picture is fetched through the API, which checks who may see the job.
        view = {k: v for k, v in job_view(job).items() if k != "challenge"}
        event = {"type": "job", "job": view}
        await redis.publish(channel(job["organizationId"]), json.dumps(event, ensure_ascii=False))
    except RedisError:
        log.warning("could not publish job event", extra={"jobId": str(job["_id"])})
