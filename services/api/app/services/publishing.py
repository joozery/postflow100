import uuid

from bson import ObjectId
from pymongo.errors import DuplicateKeyError
from redis.asyncio import Redis

from app.database.mongo import Database, Doc, now
from app.errors import ApiError
from app.models.enums import JobAction, JobStatus, Role
from app.schemas.inputs import CampaignIn, CampaignTargets
from app.security.auth import Principal, repo
from app.services.events import publish_job
from app.services.plans import ensure_capacity, plan_for
from app.services.properties import get_property, missing_for_publish
from app.services.queue import enqueue
from automation.adapters.base import Capability
from automation.adapters.registry import get_adapter
from automation.tasks.publish import refresh_campaign


def own_jobs(principal: Principal) -> Doc:
    return {"createdBy": principal.user_id} if principal.role == Role.AGENT else {}


async def _targets(db: Database, principal: Principal, body: CampaignTargets) -> list[dict]:
    accounts_repo = repo(db, principal, "website_accounts")
    listings = repo(db, principal, "published_listings")
    jobs = repo(db, principal, "publishing_jobs")
    properties = [
        await get_property(db, principal, i) for i in dict.fromkeys(body.propertyIds)
    ]
    accounts = [
        await accounts_repo.get(i, what="Account") for i in dict.fromkeys(body.accountIds)
    ]
    if len(properties) * len(accounts) > 500:
        raise ApiError(422, "TOO_MANY_TARGETS", "A campaign can create at most 500 jobs")
    for key, values in body.custom.items():
        adapter = get_adapter(key)
        allowed = {f.name: f for f in adapter.custom_fields} if adapter else {}
        for name, value in values.items():
            spec = allowed.get(name)
            if not spec or len(value) > 500 or (spec.options and value not in spec.options):
                raise ApiError(422, "VALIDATION_ERROR", f"Invalid website field {name}")

    photo_counts = {}
    for site in {account["websiteKey"] for account in accounts}:
        recipe = getattr(get_adapter(site), "recipe", None)
        if not getattr(recipe, "min_images", 0):
            continue
        # Match the worker: a photo excluded for this website cannot satisfy its minimum.
        photo_counts[site] = {
            row["_id"]: row["count"]
            for row in await repo(db, principal, "property_images").aggregate([
                {"$match": {"propertyId": {"$in": [p["_id"] for p in properties]},
                            "ready": True, "skipWebsites": {"$ne": site}}},
                {"$group": {"_id": "$propertyId", "count": {"$sum": 1}}},
            ])
        }
    targets = []
    for prop in properties:
        for account in accounts:
            adapter = get_adapter(account["websiteKey"])
            pair = {"propertyId": prop["_id"], "websiteAccountId": account["_id"]}
            problems = [f"MISSING_FIELD:{f}" for f in missing_for_publish(prop)]
            if prop["status"] != "active":
                problems.append("NOT_ACTIVE")
            if account["status"] != "connected":
                problems.append("ACCOUNT_NOT_CONNECTED")
            if not adapter:
                problems.append("NO_ADAPTER")
            elif Capability.CREATE not in adapter.capabilities:
                problems.append("CANNOT_PUBLISH")
            else:
                problems += adapter.validate_property(prop)
                filled = body.custom.get(adapter.key, {})
                problems += [f"MISSING_FIELD:{f.name}" for f in adapter.custom_fields
                             if f.required and not filled.get(f.name)]
                minimum = getattr(getattr(adapter, "recipe", None), "min_images", 0)
                if photo_counts.get(adapter.key, {}).get(prop["_id"], 0) < minimum:
                    problems.append(f"MIN_IMAGES:{minimum}")
            if await listings.find_one({**pair, "status": "active"}):
                problems.append("ALREADY_PUBLISHED")
            elif await jobs.find_one({**pair, "activeKey": {"$exists": True}}):
                problems.append("IN_PROGRESS")
            elif await jobs.find_one({**pair, "status": "failed",
                                      "errorCode": "SUBMISSION_UNCERTAIN"}):
                problems.append("UNVERIFIED")
            targets.append({"property": prop, "account": account, "adapter": adapter,
                            "problems": problems})
    return targets


async def preview(db: Database, principal: Principal, body: CampaignTargets) -> list[dict]:
    return [
        {
            "propertyId": str(t["property"]["_id"]), "propertyCode": t["property"]["code"],
            "propertyTitle": t["property"].get("title", ""),
            "accountId": str(t["account"]["_id"]), "accountLabel": t["account"]["label"],
            "websiteName": t["adapter"].name if t["adapter"] else t["account"]["websiteKey"],
            "problems": t["problems"],
            "payload": None if t["problems"] else t["adapter"].map_property(
                _plain(t["property"]), body.custom.get(t["adapter"].key, {})
            ),
        }
        for t in await _targets(db, principal, body)
    ]


def _plain(prop: Doc) -> dict:
    return {k: v for k, v in prop.items() if not isinstance(v, ObjectId) and k != "_id"}


def new_job(user_id: ObjectId, campaign_id, prop_id, code, title, account, website_name,
         action: str, custom: dict, scheduled_at) -> Doc:
    status = JobStatus.SCHEDULED if scheduled_at else JobStatus.QUEUED
    return {
        "campaignId": campaign_id, "propertyId": prop_id, "propertyCode": code,
        "propertyTitle": title, "websiteAccountId": account["_id"],
        "accountLabel": account["label"], "websiteKey": account["websiteKey"],
        "websiteName": website_name, "action": action, "custom": custom,
        "status": status.value, "progress": 0, "attempts": 0,
        "message": "Scheduled" if scheduled_at else "Queued",
        "scheduledAt": scheduled_at, "queuedAt": None if scheduled_at else now(),
        "nextAttemptAt": None, "startedAt": None, "finishedAt": None, "errorCode": None,
        "submissionAttempted": False, "cancelRequested": False,
        "createdBy": user_id, "idempotencyKey": uuid.uuid4().hex,
        "activeKey": f"{prop_id}:{account['_id']}",
    }


async def _launch(
    db: Database, redis: Redis, principal: Principal, name: str, jobs: list[Doc], scheduled_at
) -> Doc:
    await ensure_capacity(db, principal.organization_id, "monthlyJobs", len(jobs))
    campaigns = repo(db, principal, "publishing_campaigns")
    campaign = await campaigns.insert({
        "name": name, "status": "scheduled" if scheduled_at else "running",
        "scheduledAt": scheduled_at, "createdBy": principal.user_id,
    })
    if scheduled_at:
        await repo(db, principal, "schedules").insert(
            {"campaignId": campaign["_id"], "scheduledAt": scheduled_at, "status": "pending"}
        )
    jobs_repo = repo(db, principal, "publishing_jobs")
    created = []
    for job in jobs:
        try:
            created.append(await jobs_repo.insert({**job, "campaignId": campaign["_id"]}))
        except DuplicateKeyError:
            continue  # someone else started the same target a moment ago
    if not created:
        await campaigns.soft_delete({"_id": campaign["_id"]})
        raise ApiError(409, "IN_PROGRESS", "These targets are already being processed")
    for job in created:
        await publish_job(redis, job)
        if not scheduled_at:
            await enqueue(job["_id"])
    return campaign


async def create_campaign(
    db: Database, redis: Redis, principal: Principal, body: CampaignIn
) -> tuple[Doc, int]:
    if body.scheduledAt:
        if body.scheduledAt <= now():
            raise ApiError(422, "INVALID_SCHEDULE", "The scheduled time is in the past")
        if not (await plan_for(db, principal.organization_id))["limits"]["scheduling"]:
            raise ApiError(402, "PLAN_LIMIT", "Your plan does not include scheduling")
    targets = await _targets(db, principal, body)
    jobs = [
        new_job(principal.user_id, None, t["property"]["_id"], t["property"]["code"],
             t["property"]["title"], t["account"], t["adapter"].name, JobAction.PUBLISH.value,
             body.custom.get(t["adapter"].key, {}), body.scheduledAt)
        for t in targets if not t["problems"]
    ]
    if not jobs:
        raise ApiError(422, "NOTHING_TO_PUBLISH", "No target can be published",
                       [{"field": t["property"]["code"], "message": "; ".join(t["problems"])}
                        for t in targets])
    campaign = await _launch(db, redis, principal, body.name, jobs, body.scheduledAt)
    return campaign, len(targets) - len(jobs)


async def listing_action(
    db: Database, redis: Redis, principal: Principal, listing_id: str, action: str
) -> Doc:
    listing = await repo(db, principal, "published_listings").get(
        listing_id, {"status": "active"}, "Listing"
    )
    if principal.role == Role.AGENT:
        await get_property(db, principal, str(listing["propertyId"]))
    account = await repo(db, principal, "website_accounts").get(
        listing["websiteAccountId"], what="Account"
    )
    previous = await repo(db, principal, "publishing_jobs").find_one({"_id": listing["jobId"]})
    job = new_job(
        principal.user_id, None, listing["propertyId"], listing["propertyCode"],
        listing["propertyTitle"], account, listing["websiteName"], action,
        (previous or {}).get("custom", {}), None,
    )
    return await _launch(
        db, redis, principal, f"{action}: {listing['propertyCode']}", [job], None
    )


async def get_job(db: Database, principal: Principal, job_id: str) -> Doc:
    return await repo(db, principal, "publishing_jobs").get(job_id, own_jobs(principal), "Job")


async def _transition(
    db: Database, redis: Redis, principal: Principal, job: Doc, allowed: list[str],
    set_: dict, unset: list[str] | None = None,
) -> Doc:
    updated = await repo(db, principal, "publishing_jobs").update(
        {"_id": job["_id"], "status": {"$in": allowed}}, set_, unset
    )
    if not updated:
        raise ApiError(409, "INVALID_STATE", "The job is no longer in a state that allows this")
    await publish_job(redis, updated)
    await refresh_campaign(db, principal.organization_id, updated["campaignId"])
    return updated


def _requeue_fields(message: str) -> dict:
    return {"status": "queued", "queuedAt": now(), "nextAttemptAt": None, "message": message,
            "errorCode": None, "cancelRequested": False, "finishedAt": None, "progress": 0}


async def retry(db: Database, redis: Redis, principal: Principal, job_id: str) -> Doc:
    """`submissionAttempted` is kept, so the worker verifies before resubmitting."""
    job = await get_job(db, principal, job_id)
    await ensure_capacity(db, principal.organization_id, "monthlyJobs", 0)
    try:
        updated = await _transition(
            db, redis, principal, job, ["failed", "cancelled"],
            {**_requeue_fields("Queued again"), "attempts": 0,
             "activeKey": f"{job['propertyId']}:{job['websiteAccountId']}"},
        )
    except DuplicateKeyError as exc:
        raise ApiError(409, "IN_PROGRESS", "Another job for this target is running") from exc
    await enqueue(updated["_id"])
    return updated


async def not_published(db: Database, redis: Redis, principal: Principal, job_id: str) -> Doc:
    """A person looked at the website and the listing is not there: submitting again is safe."""
    job = await get_job(db, principal, job_id)
    if job.get("errorCode") != "SUBMISSION_UNCERTAIN":
        raise ApiError(409, "INVALID_STATE", "Only an unverified submission can be confirmed")
    try:
        updated = await _transition(
            db, redis, principal, job, ["failed"],
            {**_requeue_fields("Confirmed by user: not on the website"), "attempts": 0,
             "submissionAttempted": False,
             "activeKey": f"{job['propertyId']}:{job['websiteAccountId']}"},
        )
    except DuplicateKeyError as exc:
        raise ApiError(409, "IN_PROGRESS", "Another job for this target is running") from exc
    await enqueue(updated["_id"])
    return updated


async def verification_done(db: Database, redis: Redis, principal: Principal, job_id: str) -> Doc:
    job = await get_job(db, principal, job_id)
    if await db.publishing_jobs.count_documents(
        {"_id": job["_id"], "challenge.expiresAt": {"$gt": now()}}, limit=1
    ):
        raise ApiError(409, "CHALLENGE_WAITING", "Type the CAPTCHA instead; it is still waiting")
    updated = await _transition(
        db, redis, principal, job, ["verification_required"],
        {**_requeue_fields("Verification confirmed by user"), "verificationCompleted": True,
         "attempts": 0},
    )
    await enqueue(updated["_id"])
    return updated


async def answer_challenge(
    db: Database, principal: Principal, job_id: str, answer: str
) -> Doc:
    """Hand the typed CAPTCHA to the worker that is waiting with the browser open."""
    job = await get_job(db, principal, job_id)
    updated = await repo(db, principal, "publishing_jobs").collection.find_one_and_update(
        {"_id": job["_id"], "organizationId": job["organizationId"],
         "status": "verification_required", "challenge.expiresAt": {"$gt": now()}},
        {"$set": {"challengeAnswer": answer.strip(), "updatedAt": now()}},
        return_document=True,
    )
    if not updated:
        raise ApiError(409, "CHALLENGE_EXPIRED", "Too late. Resume the job to get a new one")
    return updated


async def cancel(db: Database, redis: Redis, principal: Principal, job_id: str) -> Doc:
    job = await get_job(db, principal, job_id)
    waiting = ["scheduled", "queued", "verification_required", "draft"]
    if job["status"] in waiting:
        return await _transition(
            db, redis, principal, job, waiting,
            {"status": "cancelled", "message": "Cancelled by user", "finishedAt": now()},
            ["activeKey"],
        )
    # Running: the worker stops at its next step, unless it has already submitted.
    return await _transition(
        db, redis, principal, job,
        ["processing", "authenticating", "uploading_images", "publishing"],
        {"cancelRequested": True, "message": "Cancellation requested"},
    )




async def set_auto_renew(
    db: Database, principal: Principal, enabled: bool, listing_id: str | None = None
) -> int:
    """One listing, or every listing the user may see."""
    listings = repo(db, principal, "published_listings")
    if listing_id:
        rows = [await listings.get(listing_id, {"status": "active"}, "Listing")]
    else:
        rows = await listings.find({"status": "active"}, limit=1000)
    changed = 0
    for row in rows:
        if principal.role == Role.AGENT:
            if listing_id:
                await get_property(db, principal, str(row["propertyId"]))
            elif not await repo(db, principal, "properties").find_one(
                {"_id": row["propertyId"], "assignedAgentId": principal.user_id}
            ):
                continue
        adapter = get_adapter(row["websiteKey"])
        if enabled and (not adapter or Capability.RENEW not in adapter.capabilities):
            if listing_id:
                raise ApiError(422, "UNSUPPORTED", "This website does not support renewing")
            continue
        if bool(row.get("autoRenew")) != enabled:
            await listings.update({"_id": row["_id"]}, {
                "autoRenew": enabled, "autoRenewAt": now() if enabled else None,
                "autoRenewBy": principal.user_id,
            })
            changed += 1
    return changed
