"""Periodic maintenance, triggered by Celery Beat."""

from datetime import timedelta

from redis.asyncio import Redis

from app.config import get_settings
from app.database.mongo import Database, now
from app.models.enums import RUNNING_STATUSES, JobStatus
from app.services.events import publish_job
from app.services.queue import enqueue
from automation.scheduler.bump import bump_due
from automation.tasks.publish import refresh_campaign


async def tick(db: Database, redis: Redis) -> None:
    jobs, stamp, settings = db.publishing_jobs, now(), get_settings()

    # 1. Due scheduled jobs.
    while job := await jobs.find_one_and_update(
        {"status": JobStatus.SCHEDULED.value, "scheduledAt": {"$lte": stamp}, "deletedAt": None},
        {"$set": {"status": "queued", "queuedAt": stamp, "updatedAt": stamp,
                  "message": "Queued"}},
        return_document=True,
    ):
        await refresh_campaign(db, job["organizationId"], job["campaignId"])
        await db.schedules.update_one(
            {"campaignId": job["campaignId"]},
            {"$set": {"status": "triggered", "updatedAt": stamp}},
        )
        await publish_job(redis, job)
        await enqueue(job["_id"])

    await bump_due(db, redis)

    # 2. Queued jobs whose queue message was probably lost.
    stale = stamp - timedelta(seconds=60)
    async for job in jobs.find({
        "status": "queued", "queuedAt": {"$lt": stale},
        "$or": [{"nextAttemptAt": None}, {"nextAttemptAt": {"$lt": stamp}}],
    }).limit(500):
        await jobs.update_one({"_id": job["_id"]}, {"$set": {"queuedAt": stamp}})
        await enqueue(job["_id"])

    # 3. Running jobs whose worker died. `submissionAttempted` makes the next run verify first.
    dead = stamp - timedelta(seconds=settings.job_timeout_seconds + 120)
    async for job in jobs.find({
        "status": {"$in": [s.value for s in RUNNING_STATUSES]}, "heartbeatAt": {"$lt": dead},
    }).limit(100):
        exhausted = job["attempts"] >= settings.job_max_attempts
        change: dict = {"$set": {
            "status": "failed" if exhausted else "queued", "queuedAt": stamp,
            "workerToken": None, "updatedAt": stamp, "nextAttemptAt": None,
            "message": "The worker stopped responding",
        }}
        if exhausted:
            change["$set"]["errorCode"] = (
                "SUBMISSION_UNCERTAIN" if job.get("submissionAttempted") else "WORKER_LOST"
            )
            change["$unset"] = {"activeKey": ""}
        result = await jobs.update_one(
            {"_id": job["_id"], "heartbeatAt": job["heartbeatAt"]}, change
        )
        if result.modified_count:
            await refresh_campaign(db, job["organizationId"], job["campaignId"])
            if not exhausted:
                await enqueue(job["_id"])
