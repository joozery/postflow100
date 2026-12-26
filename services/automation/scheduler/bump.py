"""Daily automatic renew ("bump") of listings the user switched it on for."""

from datetime import timedelta

from pymongo.errors import DuplicateKeyError
from redis.asyncio import Redis

from app.database.mongo import Database, Doc, now
from app.errors import ApiError
from app.models.enums import JobAction
from app.repositories.tenant import TenantRepository
from app.services.billing import may_run
from app.services.events import publish_job
from app.services.plans import ensure_capacity
from app.services.publishing import new_job
from app.services.queue import enqueue
from automation.adapters.base import Capability
from automation.adapters.registry import get_adapter

INTERVAL = timedelta(days=1)


async def bump_due(db: Database, redis: Redis) -> None:
    for _ in range(200):  # per tick; the rest follow ten seconds later
        stamp = now()
        # Moving the time forward first means two schedulers cannot take the same listing.
        listing = await db.published_listings.find_one_and_update(
            {"status": "active", "autoRenew": True, "autoRenewAt": {"$lte": stamp}},
            {"$set": {"autoRenewAt": stamp + INTERVAL}},
        )
        if not listing:
            return
        await _bump(db, redis, listing)


async def _bump(db: Database, redis: Redis, listing: Doc) -> None:
    org = listing["organizationId"]
    account = await TenantRepository(db.website_accounts, org).find_one(
        {"_id": listing["websiteAccountId"]}
    )
    adapter = get_adapter(listing["websiteKey"])
    if not account or not adapter or Capability.RENEW not in adapter.capabilities:
        await db.published_listings.update_one(
            {"_id": listing["_id"]}, {"$set": {"autoRenew": False}}
        )
        return
    if not await may_run(db, org):
        return  # tried again tomorrow, so it resumes by itself after a renewal
    try:
        await ensure_capacity(db, org, "monthlyJobs", 1)
    except ApiError:
        return
    campaigns = TenantRepository(db.publishing_campaigns, org)
    campaign = await campaigns.insert({
        "name": f"auto renew: {listing['propertyCode']}", "status": "running",
        "scheduledAt": None, "createdBy": listing["autoRenewBy"],
    })
    job = new_job(
        listing["autoRenewBy"], campaign["_id"], listing["propertyId"], listing["propertyCode"],
        listing["propertyTitle"], account, listing["websiteName"], JobAction.RENEW.value, {}, None,
    )
    try:
        created = await TenantRepository(db.publishing_jobs, org).insert(
            {**job, "automatic": True}
        )
    except DuplicateKeyError:
        # Something else is running for this listing: come back shortly.
        await campaigns.soft_delete({"_id": campaign["_id"]})
        await db.published_listings.update_one(
            {"_id": listing["_id"]}, {"$set": {"autoRenewAt": now() + timedelta(minutes=10)}}
        )
        return
    await publish_job(redis, created)
    await enqueue(created["_id"])
