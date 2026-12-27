"""The publishing engine. One call processes one job; Celery only schedules calls."""

import asyncio
import base64
import logging
import secrets
from dataclasses import dataclass
from datetime import timedelta
from functools import partial

from bson import ObjectId
from redis.asyncio import Redis

from app.config import get_settings
from app.database.mongo import Database, Doc, now
from app.models.enums import JobAction, JobStatus
from app.repositories.tenant import TenantRepository
from app.security.crypto import account_context, decrypt_json
from app.services.activity import notify
from app.services.billing import may_run
from app.services.events import publish_job
from app.services.sessions import load_session, save_session
from app.services.storage import get_storage
from automation.adapters.base import (
    AdapterError,
    Capability,
    Context,
    Image,
    Listing,
    PermanentError,
    TransientError,
    UncertainSubmission,
    VerificationRequired,
    WebsiteAdapter,
)
from automation.adapters.registry import get_adapter
from automation.utils.locks import acquire, rate_limit_wait, release
from automation.utils.redact import redact

log = logging.getLogger("post100.engine")

ANSWER_WAIT_SECONDS = 150  # must stay well inside `job_timeout_seconds`

ACTION_CAPABILITY = {
    JobAction.PUBLISH: Capability.CREATE, JobAction.UPDATE: Capability.UPDATE,
    JobAction.RENEW: Capability.RENEW, JobAction.DELETE: Capability.DELETE,
}


class Cancelled(Exception):
    pass


class Superseded(Exception):
    """Another worker took the job over; stop without writing anything."""


@dataclass
class Result:
    status: str
    retry_in: float | None = None


class Run:
    def __init__(self, db: Database, redis: Redis, job: Doc):
        self.db, self.redis, self.job = db, redis, job
        self.org: ObjectId = job["organizationId"]
        self.secrets: list[str] = []

    async def set(self, fields: Doc, unset: list[str] | None = None) -> None:
        change: Doc = {"$set": {**fields, "updatedAt": now(), "heartbeatAt": now()}}
        if unset:
            change["$unset"] = dict.fromkeys(unset, "")
        result = await self.db.publishing_jobs.update_one(
            {"_id": self.job["_id"], "organizationId": self.org,
             "workerToken": self.job["workerToken"]},
            change,
        )
        if not result.matched_count:
            raise Superseded
        self.job.update(fields)
        for key in unset or []:
            self.job.pop(key, None)
        await publish_job(self.redis, self.job)

    async def log(self, message: str, level: str = "info") -> None:
        stamp = now()
        await self.db.automation_logs.insert_one({
            "organizationId": self.org, "jobId": self.job["_id"], "level": level,
            "status": self.job["status"], "attempt": self.job["attempts"],
            "message": redact(message, self.secrets), "createdAt": stamp, "updatedAt": stamp,
        })

    async def step(
        self, status: JobStatus, progress: int, message: str, cancellable: bool = True
    ) -> None:
        if cancellable:
            fresh = await self.db.publishing_jobs.find_one(
                {"_id": self.job["_id"]}, {"cancelRequested": 1}
            )
            if fresh and fresh.get("cancelRequested"):
                raise Cancelled
        await self.set({"status": status.value, "progress": progress, "message": message})
        await self.log(message)

    async def ask(self, picture: bytes) -> str | None:
        """Show a CAPTCHA to the user and wait, with the browser still open."""
        previous, progress = self.job["status"], self.job["progress"]
        image = "data:image/png;base64," + base64.b64encode(picture).decode()
        await self.set({
            "status": JobStatus.VERIFICATION.value,
            "message": "Type the CAPTCHA shown on this job",
            "challenge": {"image": image,
                          "expiresAt": now() + timedelta(seconds=ANSWER_WAIT_SECONDS)},
        }, ["challengeAnswer"])
        await self.log("Waiting for the CAPTCHA answer", "warning")
        await notify(
            self.db, self.org, {self.job["createdBy"]}, JobStatus.VERIFICATION.value,
            f"{self.job['propertyCode']} → {self.job['websiteName']}",
            "Type the CAPTCHA shown on this job", f"/jobs/{self.job['_id']}",
        )
        answer = None
        loop = asyncio.get_running_loop()
        deadline = loop.time() + ANSWER_WAIT_SECONDS
        while loop.time() < deadline and not answer:
            await asyncio.sleep(1)
            fresh = await self.db.publishing_jobs.find_one(
                {"_id": self.job["_id"], "organizationId": self.org},
                {"challengeAnswer": 1, "cancelRequested": 1, "status": 1},
            )
            if not fresh or fresh.get("cancelRequested") or fresh["status"] == "cancelled":
                await self.set({}, ["challenge", "challengeAnswer"])
                raise Cancelled
            answer = fresh.get("challengeAnswer")
        await self.set(
            {"status": previous, "progress": progress, "message": "Continuing"},
            ["challenge", "challengeAnswer"],
        )
        return answer

    async def finish(
        self, status: JobStatus, message: str, code: str | None = None
    ) -> Result:
        fields: Doc = {
            "status": status.value, "message": redact(message, self.secrets), "errorCode": code,
            "finishedAt": now(),
        }
        if status == JobStatus.SUCCESS:
            fields["progress"] = 100
        # Waiting for a person keeps the duplicate guard; terminal states release it.
        unset = None if status == JobStatus.VERIFICATION else ["activeKey"]
        await self.set(fields, unset)
        await self.log(message, "info" if status == JobStatus.SUCCESS else "warning")
        await refresh_campaign(self.db, self.org, self.job["campaignId"])
        # A daily success would bury every other notification.
        quiet = self.job.get("automatic") and status == JobStatus.SUCCESS
        if status != JobStatus.CANCELLED and not quiet:
            owners = await self.db.memberships.distinct(
                "userId", {"organizationId": self.org, "role": "owner", "deletedAt": None}
            )
            await notify(
                self.db, self.org, {self.job["createdBy"], *owners}, status.value,
                f"{self.job['propertyCode']} → {self.job['websiteName']}",
                fields["message"], f"/jobs/{self.job['_id']}",
            )
        return Result(status.value)

    async def requeue(self, delay: float, message: str, count_attempt: bool = True) -> Result:
        fields: Doc = {
            "status": JobStatus.QUEUED.value, "message": redact(message, self.secrets),
            "nextAttemptAt": now() + timedelta(seconds=delay), "queuedAt": now(),
        }
        if not count_attempt:
            fields["attempts"] = self.job["attempts"] - 1
        await self.set(fields)
        await self.log(message, "warning")
        return Result(JobStatus.QUEUED.value, delay)


async def refresh_campaign(db: Database, org: ObjectId, campaign_id: ObjectId) -> None:
    scope = {"organizationId": org, "campaignId": campaign_id}
    statuses = set(await db.publishing_jobs.distinct("status", scope))
    if statuses <= {"success", "failed", "cancelled"}:
        status = "completed"
    elif statuses <= {"scheduled"}:
        status = "scheduled"
    else:
        status = "running"
    await db.publishing_campaigns.update_one(
        {"_id": campaign_id, "organizationId": org},
        {"$set": {"status": status, "updatedAt": now()}},
    )


async def claim(db: Database, job_id: ObjectId) -> Doc | None:
    """Atomic queued -> processing; duplicate queue messages therefore do nothing."""
    stamp = now()
    return await db.publishing_jobs.find_one_and_update(
        {"_id": job_id, "status": JobStatus.QUEUED.value, "deletedAt": None,
         "$or": [{"nextAttemptAt": None}, {"nextAttemptAt": {"$lte": stamp}}]},
        {"$set": {"status": JobStatus.PROCESSING.value, "workerToken": secrets.token_hex(8),
                  "startedAt": stamp, "heartbeatAt": stamp, "finishedAt": None,
                  "errorCode": None, "updatedAt": stamp},
         "$inc": {"attempts": 1}},
        return_document=True,
    )


async def run_job(db: Database, redis: Redis, job_id: ObjectId) -> Result | None:
    job = await claim(db, job_id)
    if not job:
        return None
    run = Run(db, redis, job)
    try:
        return await _execute(run)
    except Superseded:
        return None
    except Cancelled:
        return await run.finish(JobStatus.CANCELLED, "Cancelled by user")


async def _execute(run: Run) -> Result:
    db, job, settings = run.db, run.job, get_settings()
    await run.step(JobStatus.PROCESSING, 5, "Validating job")

    # A job scheduled while paid must not run after the membership has ended.
    if not await may_run(db, run.org):
        return await run.finish(
            JobStatus.FAILED, "The membership has expired", "SUBSCRIPTION_EXPIRED"
        )

    # Tenant-scoped lookups: a job can never touch another organization's data.
    properties = TenantRepository(db.properties, run.org)
    accounts = TenantRepository(db.website_accounts, run.org)
    prop = await properties.find_one({"_id": job["propertyId"]})
    account = await accounts.find_one({"_id": job["websiteAccountId"]})
    adapter = get_adapter(job["websiteKey"])
    action = JobAction(job["action"])
    if not account:
        return await run.finish(JobStatus.FAILED, "Account was disconnected", "NO_ACCOUNT")
    if not prop and action != JobAction.DELETE:
        return await run.finish(JobStatus.FAILED, "Property no longer exists", "NO_PROPERTY")
    if not adapter or account["websiteKey"] != adapter.key:
        return await run.finish(JobStatus.FAILED, "Integration is not available", "NO_ADAPTER")
    if ACTION_CAPABILITY[action] not in adapter.capabilities:
        return await run.finish(
            JobStatus.FAILED, f"The website does not support {action.value}", "UNSUPPORTED"
        )
    if action in (JobAction.PUBLISH, JobAction.UPDATE) and prop:
        if problems := adapter.validate_property(prop):
            return await run.finish(JobStatus.FAILED, "; ".join(problems), "INVALID_PROPERTY")

    lock_key = f"lock:account:{account['_id']}"
    token = await acquire(run.redis, lock_key, settings.job_timeout_seconds + 60)
    if not token:
        return await run.requeue(5, "Waiting: the account is busy", count_attempt=False)
    try:
        wait = await rate_limit_wait(run.redis, adapter.key, adapter.rate_limit_per_minute)
        if wait:
            return await run.requeue(wait, "Waiting: website rate limit", count_attempt=False)
        credentials = decrypt_json(
            account["credentials"], account_context(run.org, account["_id"])
        )
        run.secrets = [v for k, v in credentials.items() if k != "username"]
        ctx = Context(
            db=db, organization_id=run.org, account_id=account["_id"], credentials=credentials,
            settings=account.get("settings", {}), attempt=job["attempts"],
            verification_completed=bool(job.get("verificationCompleted")),
            step_delay=settings.demo_step_delay_seconds,
            reference=job["propertyCode"],
            session_state=load_session(account),
            ask_human=run.ask,
        )
        before = ctx.session_state
        try:
            async with asyncio.timeout(settings.job_timeout_seconds):
                return await _perform(run, adapter, ctx, prop, action)
        except (Cancelled, Superseded):
            raise
        except VerificationRequired as exc:
            return await run.finish(JobStatus.VERIFICATION, str(exc), exc.code)
        except PermanentError as exc:
            return await run.finish(JobStatus.FAILED, str(exc), exc.code)
        except Exception as exc:
            code = exc.code if isinstance(exc, AdapterError) else "UNEXPECTED"
            if isinstance(exc, TimeoutError):
                code, message = "TIMEOUT", "The job timed out"
            elif isinstance(exc, AdapterError):
                message = str(exc)
            else:
                log.exception("job crashed", extra={"jobId": str(job["_id"])})
                message = f"Unexpected error ({type(exc).__name__})"
            if job["attempts"] < settings.job_max_attempts:
                delay = settings.job_retry_base_seconds * 2 ** (job["attempts"] - 1)
                return await run.requeue(delay, f"{message}. Retrying in {delay}s")
            return await _give_up(run, adapter, ctx, message, code)
        finally:
            await adapter.close(ctx)
            if ctx.session_state and ctx.session_state != before:
                await save_session(db, run.org, account["_id"], ctx.session_state)
    finally:
        await release(run.redis, lock_key, token)


async def _give_up(
    run: Run, adapter: WebsiteAdapter, ctx: Context, message: str, code: str
) -> Result:
    if run.job.get("submissionAttempted") and run.job["action"] == JobAction.PUBLISH:
        if Capability.VERIFY not in adapter.capabilities:
            return await run.finish(
                JobStatus.FAILED,
                f"{message}. Check the website by hand before publishing again",
                "SUBMISSION_UNCERTAIN",
            )
        try:
            found = await adapter.find_listing(ctx, run.job["idempotencyKey"])
        except Exception:
            return await run.finish(JobStatus.FAILED, message, "SUBMISSION_UNCERTAIN")
        if found:
            return await _succeed(run, found)
        await run.set({"submissionAttempted": False})
    return await run.finish(JobStatus.FAILED, message, code)


async def _succeed(run: Run, listing: Listing) -> Result:
    job, stamp = run.job, now()
    await run.db.published_listings.update_one(
        {"organizationId": run.org, "propertyId": job["propertyId"],
         "websiteAccountId": job["websiteAccountId"], "status": "active"},
        {"$set": {"externalId": listing.external_id, "url": listing.url, "jobId": job["_id"],
                  "updatedAt": stamp},
         "$setOnInsert": {"websiteKey": job["websiteKey"], "websiteName": job["websiteName"],
                          "propertyCode": job["propertyCode"],
                          "propertyTitle": job["propertyTitle"],
                          "accountLabel": job["accountLabel"], "publishedAt": stamp,
                          "renewedAt": None, "createdAt": stamp, "deletedAt": None}},
        upsert=True,
    )
    await run.set({"externalListingId": listing.external_id, "publishedUrl": listing.url})
    return await run.finish(JobStatus.SUCCESS, "Published and verified")


async def _images(run: Run, property_id: ObjectId) -> list[Image]:
    rows = await TenantRepository(run.db.property_images, run.org).find(
        {"propertyId": property_id, "ready": True, "skipWebsites": {"$ne": run.job["websiteKey"]}},
        sort=[("isCover", -1), ("order", 1)],
    )
    storage = get_storage()
    return [
        Image(row["filename"], row["contentType"], partial(storage.get, row["key"]))
        for row in rows
    ]


async def _perform(
    run: Run, adapter: WebsiteAdapter, ctx: Context, prop: Doc | None, action: JobAction
) -> Result:
    job = run.job
    await run.step(JobStatus.AUTHENTICATING, 20, "Signing in")
    await adapter.authenticate(ctx)

    listings = TenantRepository(run.db.published_listings, run.org)
    current = await listings.find_one({
        "propertyId": job["propertyId"], "websiteAccountId": job["websiteAccountId"],
        "status": "active",
    })

    if action == JobAction.PUBLISH:
        if current:
            return await run.finish(
                JobStatus.FAILED, "This property is already listed there", "DUPLICATE_LISTING"
            )
        key = job["idempotencyKey"]
        if job.get("submissionAttempted"):
            await run.step(JobStatus.PUBLISHING, 70, "Checking whether it was already submitted",
                           cancellable=False)
            if Capability.VERIFY not in adapter.capabilities:
                # Some websites show a listing only after a moderator has approved it.
                assert prop
                if found := await adapter.already_listed(
                        ctx, adapter.map_property(prop, job.get("custom", {})), key):
                    return await _succeed(run, found)
                return await run.finish(
                    JobStatus.FAILED, "Check the website by hand before publishing again",
                    "SUBMISSION_UNCERTAIN",
                )
            if found := await adapter.find_listing(ctx, key):
                return await _succeed(run, found)
        assert prop
        await run.step(JobStatus.UPLOADING, 40, "Uploading images")
        images = await _images(run, prop["_id"])
        references = await adapter.upload_images(ctx, images) if images else []
        payload = adapter.map_property(prop, job.get("custom", {}))
        await run.step(JobStatus.PUBLISHING, 70, "Submitting listing")
        # Persisted BEFORE submitting: a crash from here on forces a verification.
        await run.set({"submissionAttempted": True})
        try:
            listing = await adapter.create_listing(ctx, payload, references, key)
        except (TransientError, PermanentError, VerificationRequired):
            await run.set({"submissionAttempted": False})  # definitely not submitted
            raise
        if Capability.VERIFY in adapter.capabilities:
            await run.step(JobStatus.PUBLISHING, 90, "Verifying result", cancellable=False)
            verified = await adapter.find_listing(ctx, key)
            if not verified:
                raise UncertainSubmission("The listing could not be verified")
            listing = verified
        return await _succeed(run, listing)

    if not current:
        return await run.finish(JobStatus.FAILED, "There is no active listing", "NO_LISTING")
    await run.step(JobStatus.PUBLISHING, 60, f"Sending {action.value} request")
    changes: Doc = {"updatedAt": now(), "jobId": job["_id"]}
    if action == JobAction.UPDATE:
        assert prop
        await adapter.update_listing(
            ctx, current["externalId"], adapter.map_property(prop, job.get("custom", {}))
        )
    elif action == JobAction.RENEW:
        await adapter.renew_listing(ctx, current["externalId"])
        changes["renewedAt"] = now()
    else:
        await adapter.delete_listing(ctx, current["externalId"])
        changes["status"] = "removed"
    await listings.update({"_id": current["_id"]}, changes)
    return await run.finish(JobStatus.SUCCESS, f"{action.value.capitalize()} completed")


