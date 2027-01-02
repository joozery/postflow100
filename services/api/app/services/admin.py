"""What the platform's owner sees: every organization together. Only for `/admin` routes."""

import asyncio
import re
from datetime import UTC, date, datetime, timedelta

from bson import ObjectId

from app.database.mongo import Database, Doc, now, serialize
from app.models.enums import ACTIVE_STATUSES, JobStatus
from app.repositories.tenant import oid

BANGKOK = timedelta(hours=7)
TIMEZONE = "Asia/Bangkok"
SOON = timedelta(days=7)
STATES = ("active", "expiring", "expired", "unpaid", "suspended")
LIVE = {"status": "active", "deletedAt": None}


def month_start(back: int = 0) -> datetime:
    """Midnight in Thailand on the first of this month, or of `back` months ago."""
    local = now() + BANGKOK
    index = local.year * 12 + local.month - 1 - back
    first = local.replace(year=index // 12, month=index % 12 + 1, day=1,
                          hour=0, minute=0, second=0, microsecond=0)
    return first - BANGKOK


async def rows(collection, pipeline: list[Doc]) -> list[Doc]:
    return await (await collection.aggregate(pipeline)).to_list()


async def names(db: Database, ids) -> dict[ObjectId, str]:
    return {o["_id"]: o["name"] async for o in db.organizations.find(
        {"_id": {"$in": list(set(ids))}}, {"name": 1})}


def _customers() -> list[Doc]:
    """Every organization with its membership and the state it is in today."""
    ends, today = "$sub.currentPeriodEnd", now()
    return [
        {"$lookup": {"from": "subscriptions", "localField": "_id",
                     "foreignField": "organizationId", "as": "sub"}},
        {"$set": {"sub": {"$first": "$sub"}}},
        {"$project": {
            "name": 1, "createdAt": 1, "endsAt": ends, "planCode": "$sub.planCode",
            "state": {"$switch": {"branches": [
                {"case": {"$gt": ["$sub.suspendedAt", None]}, "then": "suspended"},
                {"case": {"$gt": [ends, today + SOON]}, "then": "active"},
                {"case": {"$gt": [ends, today]}, "then": "expiring"},
                {"case": {"$gt": [ends, None]}, "then": "expired"},
            ], "default": "unpaid"}}}},
    ]


async def _counts(collection, match: Doc) -> dict[ObjectId, int]:
    return {r["_id"]: r["n"] for r in await rows(collection, [
        {"$match": match}, {"$group": {"_id": "$organizationId", "n": {"$sum": 1}}}])}


async def _with_details(db: Database, orgs: list[Doc]) -> list[dict]:
    mine = {"organizationId": {"$in": [o["_id"] for o in orgs]}}
    kept = {**mine, "deletedAt": None}
    members, properties, listings, jobs = await asyncio.gather(
        db.memberships.find({**kept, "role": "owner"}).sort("createdAt", 1).to_list(),
        _counts(db.properties, kept),
        _counts(db.published_listings, {**mine, **LIVE}),
        _counts(db.publishing_jobs, {**kept, "createdAt": {"$gte": month_start()}}),
    )
    users = {u["_id"]: u async for u in db.users.find(
        {"_id": {"$in": [m["userId"] for m in members]}},
        {"name": 1, "email": 1, "isSuperAdmin": 1})}
    owners: dict[ObjectId, Doc] = {}
    for member in members:
        owners.setdefault(member["organizationId"], users.get(member["userId"], {}))
    return [{
        **serialize(o),
        "ownerName": owners.get(o["_id"], {}).get("name", ""),
        "ownerEmail": owners.get(o["_id"], {}).get("email", ""),
        "isAdmin": bool(owners.get(o["_id"], {}).get("isSuperAdmin")),
        "properties": properties.get(o["_id"], 0), "listings": listings.get(o["_id"], 0),
        "jobsThisMonth": jobs.get(o["_id"], 0),
    } for o in orgs]


# Who needs a call first: a membership about to end, then one that just ended.
URGENCY = ["expiring", "expired", "unpaid", "active", "suspended"]


async def customers(
    db: Database, q: str, state: str, number: int, size: int, sort: str = "newest"
) -> dict:
    match: Doc = {}
    if q:
        text = {"$regex": re.escape(q), "$options": "i"}
        users = await db.users.distinct("_id", {"$or": [{"name": text}, {"email": text}]})
        orgs = await db.memberships.distinct(
            "organizationId", {"userId": {"$in": users}, "deletedAt": None})
        match = {"$or": [{"name": text}, {"_id": {"$in": orgs}}]}
    base = [{"$match": match}, *_customers()]
    chosen = {"$match": {"state": state} if state else {}}
    order: list[Doc] = [{"$sort": {"createdAt": -1, "_id": -1}}]
    if sort == "urgent":
        # Days from today either way, so the most recently expired come before the old ones.
        order = [{"$set": {"rank": {"$indexOfArray": [URGENCY, "$state"]},
                           "gap": {"$abs": {"$subtract": ["$endsAt", now()]}}}},
                 {"$sort": {"rank": 1, "gap": 1, "createdAt": -1, "_id": -1}},
                 {"$unset": ["rank", "gap"]}]
    found, totals = await asyncio.gather(
        rows(db.organizations, [*base, chosen, *order,
                                {"$skip": (number - 1) * size}, {"$limit": size}]),
        rows(db.organizations, [*base, {"$group": {"_id": "$state", "n": {"$sum": 1}}}]),
    )
    summary = {r["_id"]: r["n"] for r in totals}
    return {"items": await _with_details(db, found), "summary": summary, "page": number,
            "pageSize": size, "total": summary.get(state, 0) if state else sum(summary.values())}


async def customer(db: Database, id_: ObjectId) -> dict | None:
    found = await rows(db.organizations, [{"$match": {"_id": id_}}, *_customers()])
    if not found:
        return None
    scope: Doc = {"organizationId": id_}
    details, members, accounts, activity = await asyncio.gather(
        _with_details(db, found),
        db.memberships.find({**scope, "deletedAt": None}).sort("createdAt", 1).to_list(),
        # Named fields only: a customer's website password never leaves its own account.
        db.website_accounts.find({**scope, "deletedAt": None}, {
            "websiteKey": 1, "label": 1, "status": 1, "lastError": 1, "lastCheckedAt": 1,
        }).sort("label", 1).to_list(),
        db.audit_logs.find(scope).sort("createdAt", -1).limit(10).to_list(),
    )
    users = {u["_id"]: u async for u in db.users.find(
        {"_id": {"$in": [m["userId"] for m in members]}}, {"name": 1, "email": 1})}
    return {
        **details[0],
        "members": [{"id": str(m["_id"]), "role": m["role"],
                     "name": users.get(m["userId"], {}).get("name", ""),
                     "email": users.get(m["userId"], {}).get("email", "")} for m in members],
        "accounts": serialize(accounts), "activity": serialize(activity),
    }


def outcome(job: Doc) -> str:
    """How a post ended. `unsure`: it was sent, but the website has not shown the listing."""
    if job["status"] == JobStatus.FAILED:
        return "unsure" if job.get("errorCode") == "SUBMISSION_UNCERTAIN" else "failed"
    done = (JobStatus.SUCCESS, JobStatus.CANCELLED)
    return job["status"] if job["status"] in done else "waiting"


async def usage(db: Database, id_: ObjectId, day: date | None) -> dict:
    """What one customer posted on one day in Thailand, and how each post ended.

    A job counts once, on the day it last ran; one that has not run yet, on the day it is due.
    """
    from app.services.events import job_view

    day = day or (now() + BANGKOK).date()
    start = datetime(day.year, day.month, day.day, tzinfo=UTC) - BANGKOK
    docs = await rows(db.publishing_jobs, [
        {"$match": {"organizationId": id_, "deletedAt": None, "action": "publish"}},
        # A retried job keeps its old `startedAt` while it waits, so the later of the two counts.
        {"$set": {"usedAt": {"$ifNull": [
            "$finishedAt", {"$max": ["$startedAt", "$queuedAt"]}, "$scheduledAt", "$createdAt"]}}},
        {"$match": {"usedAt": {"$gte": start, "$lt": start + timedelta(days=1)}}},
        {"$sort": {"usedAt": -1, "_id": -1}},
        {"$unset": "challenge"},
    ])
    items = [{**job_view(d), "outcome": outcome(d)} for d in docs]
    counts = dict.fromkeys(("success", "failed", "unsure", "waiting", "cancelled"), 0)
    for item in items:
        counts[item["outcome"]] += 1
    return {"date": day.isoformat(), "total": len(items), "counts": counts,
            "websites": len({d["websiteKey"] for d in docs}),
            "properties": len({d["propertyId"] for d in docs}), "items": items}


async def _revenue(db: Database, months: int = 12) -> list[dict]:
    paid = {r["_id"]: r["n"] for r in await rows(db.payments, [
        {"$match": {"status": "approved", "reviewedAt": {"$gte": month_start(months - 1)}}},
        {"$group": {"_id": {"$dateToString": {
            "format": "%Y-%m", "date": "$reviewedAt", "timezone": TIMEZONE}},
            "n": {"$sum": "$amountThb"}}},
    ])}
    keys = [(month_start(back) + BANGKOK).strftime("%Y-%m") for back in range(months - 1, -1, -1)]
    return [{"month": key, "amountThb": paid.get(key, 0)} for key in keys]


async def overview(db: Database) -> dict:
    day = now() - timedelta(days=1)
    broken = {"status": {"$in": ["error", "verification_required"]}, "deletedAt": None}
    states, latest, jobs = await asyncio.gather(
        rows(db.organizations, [*_customers(), {"$group": {"_id": "$state", "n": {"$sum": 1}}}]),
        rows(db.organizations, [*_customers(), {"$sort": {"createdAt": -1}}, {"$limit": 6}]),
        rows(db.publishing_jobs, [{"$group": {"_id": "$status", "n": {"$sum": 1}}}]),
    )
    new, pending, listings, failed, accounts = await asyncio.gather(
        db.organizations.count_documents({"createdAt": {"$gte": month_start()}}),
        db.payments.count_documents({"status": "pending"}),
        db.published_listings.count_documents(LIVE),
        db.publishing_jobs.count_documents({"status": "failed", "finishedAt": {"$gte": day}}),
        db.website_accounts.count_documents(broken),
    )
    revenue = await _revenue(db)
    state = {r["_id"]: r["n"] for r in states}
    job = {r["_id"]: r["n"] for r in jobs}
    return {
        "attention": {
            "payments": pending, "expiring": state.get("expiring", 0), "failedJobs": failed,
            "verification": job.get("verification_required", 0), "accounts": accounts,
        },
        "kpis": {
            "customers": sum(state.values()),
            "paying": state.get("active", 0) + state.get("expiring", 0),
            "newCustomers": new,
            "revenue": revenue[-1]["amountThb"], "revenueBefore": revenue[-2]["amountThb"],
            "listings": listings, "activeJobs": sum(job.get(s, 0) for s in ACTIVE_STATUSES),
        },
        "revenue": revenue, "latest": await _with_details(db, latest),
    }


async def websites(db: Database, days: int) -> list[dict]:
    from automation.adapters.registry import ADAPTERS

    def count(status: str) -> Doc:
        return {"$sum": {"$cond": [{"$eq": ["$status", status]}, 1, 0]}}

    since = {"createdAt": {"$gte": now() - timedelta(days=days)}}
    jobs, failures, accounts, listings = await asyncio.gather(
        rows(db.publishing_jobs, [{"$match": since}, {"$group": {
            "_id": "$websiteKey", "success": count("success"), "failed": count("failed"),
            "lastAt": {"$max": "$finishedAt"},
            "avgMs": {"$avg": {"$cond": [{"$eq": ["$status", "success"]}, {
                "$subtract": ["$finishedAt", "$startedAt"]}, None]}}}}]),
        rows(db.publishing_jobs, [{"$match": {**since, "status": "failed"}},
                                  {"$sort": {"createdAt": -1}}, {"$group": {
                                      "_id": "$websiteKey", "message": {"$first": "$message"}}}]),
        rows(db.website_accounts, [{"$match": {"deletedAt": None}}, {"$group": {
            "_id": "$websiteKey", "connected": count("connected"), "all": {"$sum": 1}}}]),
        rows(db.published_listings, [{"$match": LIVE}, {"$group": {
            "_id": "$websiteKey", "n": {"$sum": 1}}}]),
    )
    job, failure, account, listing = (
        {r["_id"]: r for r in found} for found in (jobs, failures, accounts, listings))
    items = []
    for key, adapter in ADAPTERS.items():
        if adapter.is_demo or not (key in job or key in account or key in listing):
            continue
        done, linked = job.get(key, {}), account.get(key, {})
        items.append({
            "key": key, "name": adapter.name,
            "success": done.get("success", 0), "failed": done.get("failed", 0),
            "avgMs": done.get("avgMs"), "lastAt": serialize(done.get("lastAt")),
            "lastError": failure.get(key, {}).get("message", ""),
            "connected": linked.get("connected", 0),
            "broken": linked.get("all", 0) - linked.get("connected", 0),
            "listings": listing.get(key, {}).get("n", 0),
        })
    return sorted(items, key=lambda i: (-i["failed"], -i["success"], i["name"]))


GROUPS = {
    "active": [*ACTIVE_STATUSES, JobStatus.SCHEDULED], "attention": ["verification_required"],
    "failed": ["failed"], "success": ["success"],
}


async def jobs(db: Database, group: str, website: str, customer_id: str, q: str,
               number: int, size: int) -> dict:
    from app.services.events import job_view

    query: Doc = {"deletedAt": None}
    if group:
        query["status"] = {"$in": GROUPS[group]}
    if website:
        query["websiteKey"] = website
    if customer_id:
        query["organizationId"] = oid(customer_id, "Organization")
    if q:
        text = {"$regex": re.escape(q), "$options": "i"}
        query["$or"] = [{"propertyCode": text}, {"propertyTitle": text}, {"message": text}]
    docs = await db.publishing_jobs.find(query).sort("createdAt", -1).skip(
        (number - 1) * size).limit(size).to_list()
    org = await names(db, [d["organizationId"] for d in docs])
    return {
        "items": [{**{k: v for k, v in job_view(d).items() if k != "challenge"},
                   "organizationName": org.get(d["organizationId"], "")} for d in docs],
        "total": await db.publishing_jobs.count_documents(query),
        "page": number, "pageSize": size,
    }
