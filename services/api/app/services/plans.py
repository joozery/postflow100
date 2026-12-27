"""Plan limits live in `subscription_plans`; nothing about them is hardcoded in checks."""

from bson import ObjectId

from app.database.mongo import Database, Doc, now
from app.errors import ApiError

FREE = "monthly"  # fallback when an organization has no subscription row
UNLIMITED = -1


def _plan(code, name, order, properties, websites, jobs, members, storage_mb, scheduling):
    return {
        "code": code, "name": name, "order": order,
        "limits": {
            "properties": properties, "websites": websites, "monthlyJobs": jobs,
            "members": members, "storageMb": storage_mb, "scheduling": scheduling,
        },
    }


# Initial data only. Edit the documents in MongoDB to change the price or the limits.
DEFAULT_PLANS = [
    # members = 1: one membership is one person.
    {**_plan("monthly", "Monthly", 4, 2000, 100, 20_000, 1, 20_000, True),
     # What can be bought. Edit the document in MongoDB to change prices.
     "options": [{"months": 1, "days": 30, "priceThb": 1200},
                 {"months": 6, "days": 180, "priceThb": 7200},
                 {"months": 12, "days": 365, "priceThb": 10_000}]},
    _plan("free", "Free", 0, 20, 2, 50, 3, 500, True),
    _plan("starter", "Starter", 1, 200, 5, 1000, 5, 5_000, True),
    _plan("professional", "Professional", 2, 2000, 30, 20_000, 25, 50_000, True),
    _plan("enterprise", "Enterprise", 3, UNLIMITED, UNLIMITED, UNLIMITED, UNLIMITED,
          UNLIMITED, True),
]


def paid(organization_id: ObjectId) -> Doc:
    """The one place that decides whose membership counts. Suspended ones do not."""
    return {"organizationId": organization_id, "currentPeriodEnd": {"$gt": now()},
            "suspendedAt": None}


async def seed_plans(db: Database) -> None:
    for plan in DEFAULT_PLANS:
        await db.subscription_plans.update_one(
            {"code": plan["code"]},
            {"$setOnInsert": {**plan, "createdAt": now(), "updatedAt": now()}},
            upsert=True,
        )


async def plan_for(db: Database, organization_id: ObjectId) -> Doc:
    sub = await db.subscriptions.find_one({"organizationId": organization_id})
    plan = await db.subscription_plans.find_one({"code": sub["planCode"] if sub else FREE})
    if not plan:
        raise ApiError(500, "PLAN_MISSING", "Subscription plan is not configured")
    return plan


async def usage(db: Database, organization_id: ObjectId) -> dict:
    base = {"organizationId": organization_id, "deletedAt": None}
    month = now().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    stored = await (await db.property_images.aggregate([
        {"$match": base},
        {"$group": {"_id": None, "bytes": {"$sum": "$size"}}},
    ])).to_list()
    return {
        "properties": await db.properties.count_documents(base),
        "websites": len(await db.website_accounts.distinct("websiteKey", base)),
        "monthlyJobs": await db.publishing_jobs.count_documents(
            {**base, "createdAt": {"$gte": month}}
        ),
        "members": await db.memberships.count_documents(base),
        "storageMb": round((stored[0]["bytes"] if stored else 0) / 1024 / 1024, 2),
    }


async def ensure_capacity(
    db: Database, organization_id: ObjectId, key: str, adding: float = 1
) -> None:
    limit = (await plan_for(db, organization_id))["limits"][key]
    if limit != UNLIMITED and (await usage(db, organization_id))[key] + adding > limit:
        raise ApiError(
            402, "PLAN_LIMIT", f"Your plan limit for {key} is {limit}",
            {"limit": key, "max": limit},
        )
