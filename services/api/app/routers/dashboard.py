from datetime import timedelta

from fastapi import APIRouter, Query

from app.database.mongo import now, serialize
from app.models.enums import ACTIVE_STATUSES
from app.security.auth import DB, Auth, repo
from app.services import accounts, properties, publishing
from app.services.events import job_view

router = APIRouter(tags=["dashboard"])
TIMEZONE = "Asia/Bangkok"


async def by_day(aggregate, scope: dict, days: int) -> list[dict]:
    since = now() - timedelta(days=days)
    rows = await aggregate([
        {"$match": {**scope, "finishedAt": {"$gte": since},
                    "status": {"$in": ["success", "failed"]}}},
        {"$group": {"_id": {"d": {"$dateToString": {
            "format": "%Y-%m-%d", "date": "$finishedAt", "timezone": TIMEZONE}},
            "s": "$status"}, "n": {"$sum": 1}}},
    ])
    found = {(r["_id"]["d"], r["_id"]["s"]): r["n"] for r in rows}
    today = now() + timedelta(hours=7)
    dates = [(today - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days - 1, -1, -1)]
    return [{"date": d, "success": found.get((d, "success"), 0),
             "failed": found.get((d, "failed"), 0)} for d in dates]


@router.get("/dashboard")
async def dashboard(db: DB, principal: Auth):
    props = properties.properties_repo(db, principal)
    jobs = repo(db, principal, "publishing_jobs")
    visible = properties.visible_to(principal)
    mine = publishing.own_jobs(principal)
    totals = {r["_id"]: r["n"] for r in await jobs.aggregate(
        [{"$match": mine}, {"$group": {"_id": "$status", "n": {"$sum": 1}}}]
    )}
    listed = await repo(db, principal, "published_listings").aggregate([
        {"$match": {"status": "active"}},
        {"$group": {"_id": "$propertyId"}},
        {"$lookup": {"from": "properties", "localField": "_id", "foreignField": "_id",
                     "as": "p"}},
        {"$match": {f"p.{k}": v for k, v in visible.items()} if visible else {}},
        {"$count": "n"},
    ])
    connected = await accounts.accounts_repo(db, principal).find(sort=[("createdAt", -1)])
    recent = await props.find(visible, [("updatedAt", -1)], limit=50)
    active = await jobs.find(
        {**mine, "status": {"$in": [*ACTIVE_STATUSES, "verification_required"]}},
        [("createdAt", -1)], limit=8,
    )
    upcoming = await jobs.find({**mine, "status": "scheduled"}, [("scheduledAt", 1)], limit=5)
    activity = await repo(db, principal, "audit_logs").find(
        {"userId": principal.user_id} if visible else None, [("createdAt", -1)], limit=10
    )
    return {
        "kpis": {
            "properties": await props.count(visible),
            "publishedProperties": listed[0]["n"] if listed else 0,
            "activeJobs": sum(totals.get(s, 0) for s in ACTIVE_STATUSES),
            "successful": totals.get("success", 0),
            "failed": totals.get("failed", 0),
            "connectedWebsites": len(
                {a["websiteKey"] for a in connected if a["status"] == "connected"}
            ),
        },
        "recentProperties": await properties.present(db, principal, recent),
        "activeJobs": [job_view(j) for j in active],
        "accounts": [accounts.view(a) for a in connected[:8]],
        "chart": await by_day(jobs.aggregate, mine, 14),
        "activity": serialize(activity),
        "upcoming": [job_view(j) for j in upcoming],
    }


def _ratio() -> dict:
    def count(status: str) -> dict:
        return {"$sum": {"$cond": [{"$eq": ["$status", status]}, 1, 0]}}

    return {"total": {"$sum": 1}, "success": count("success"), "failed": count("failed")}


@router.get("/analytics")
async def analytics(db: DB, principal: Auth, days: int = Query(30, ge=7, le=365)):
    jobs = repo(db, principal, "publishing_jobs")
    scope = publishing.own_jobs(principal)
    match = {"$match": {**scope, "createdAt": {"$gte": now() - timedelta(days=days)}}}
    websites = await jobs.aggregate([match, {"$group": {
        "_id": "$websiteName", **_ratio(),
        "avgMs": {"$avg": {"$subtract": ["$finishedAt", "$startedAt"]}},
    }}, {"$sort": {"total": -1}}])
    by_property = await jobs.aggregate([match, {"$group": {
        "_id": "$propertyId", "code": {"$first": "$propertyCode"},
        "title": {"$first": "$propertyTitle"}, **_ratio(),
    }}, {"$sort": {"total": -1}}, {"$limit": 50}])
    return {"daily": await by_day(jobs.aggregate, scope, days), "websites": serialize(websites),
            "properties": serialize(by_property)}
