from fastapi import APIRouter, Query, Request

from app.database.mongo import serialize
from app.models.enums import JobStatus, Role
from app.repositories.tenant import oid
from app.schemas.common import page
from app.schemas.inputs import (
    AutoRenewIn,
    CampaignIn,
    CampaignTargets,
    ChallengeIn,
    ListingActionIn,
)
from app.security.auth import DB, Auth, Editor, repo
from app.services import publishing as service
from app.services.activity import audit
from app.services.events import job_view
from app.services.properties import properties_repo, visible_to

router = APIRouter(tags=["publishing"])


@router.post("/campaigns/preview")
async def preview(body: CampaignTargets, db: DB, principal: Editor):
    return {"items": serialize(await service.preview(db, principal, body))}


@router.post("/campaigns", status_code=201)
async def create(body: CampaignIn, db: DB, principal: Editor, request: Request):
    campaign, skipped = await service.create_campaign(db, request.app.state.redis, principal, body)
    await audit(db, principal, "campaign.create", campaign["name"], campaign["_id"])
    return {**serialize(campaign), "skipped": skipped}


async def _counts(db: DB, principal: Auth, campaign_ids: list) -> dict:
    rows = await repo(db, principal, "publishing_jobs").aggregate([
        {"$match": {"campaignId": {"$in": campaign_ids}}},
        {"$group": {"_id": {"c": "$campaignId", "s": "$status"}, "n": {"$sum": 1}}},
    ])
    counts: dict = {}
    for row in rows:
        counts.setdefault(row["_id"]["c"], {})[row["_id"]["s"]] = row["n"]
    return counts


@router.get("/campaigns")
async def campaigns(
    db: DB, principal: Auth, number: int = Query(1, alias="page", ge=1),
    pageSize: int = Query(20, ge=1, le=100),
):
    repository = repo(db, principal, "publishing_campaigns")
    query = service.own_jobs(principal)
    docs = await repository.find(query, [("createdAt", -1)], (number - 1) * pageSize, pageSize)
    counts = await _counts(db, principal, [d["_id"] for d in docs])
    items = [{**serialize(d), "jobCounts": counts.get(d["_id"], {})} for d in docs]
    return page(items, await repository.count(query), number, pageSize)


@router.get("/campaigns/{campaign_id}")
async def campaign(campaign_id: str, db: DB, principal: Auth):
    doc = await repo(db, principal, "publishing_campaigns").get(
        campaign_id, service.own_jobs(principal), "Campaign"
    )
    jobs = await repo(db, principal, "publishing_jobs").find(
        {"campaignId": doc["_id"]}, [("createdAt", 1)]
    )
    return {**serialize(doc), "jobs": [job_view(j) for j in jobs]}


@router.get("/jobs")
async def jobs(
    db: DB, principal: Auth, status: str = "", campaignId: str = "", propertyId: str = "",
    number: int = Query(1, alias="page", ge=1), pageSize: int = Query(20, ge=1, le=100),
):
    repository = repo(db, principal, "publishing_jobs")
    query = service.own_jobs(principal)
    valid = [s for s in status.split(",") if s in JobStatus]
    if valid:
        query["status"] = {"$in": valid}
    if campaignId:
        query["campaignId"] = oid(campaignId)
    if propertyId:
        query["propertyId"] = oid(propertyId)
    sort = [("scheduledAt", 1)] if valid == ["scheduled"] else [("createdAt", -1), ("_id", -1)]
    docs = await repository.find(query, sort, (number - 1) * pageSize, pageSize)
    summary = await repository.aggregate(
        [{"$match": service.own_jobs(principal)},
         {"$group": {"_id": "$status", "n": {"$sum": 1}}}]
    )
    result = page([job_view(d) for d in docs], await repository.count(query), number, pageSize)
    return {**result, "summary": {r["_id"]: r["n"] for r in summary}}


@router.get("/jobs/{job_id}")
async def job(job_id: str, db: DB, principal: Auth):
    return job_view(await service.get_job(db, principal, job_id))


@router.get("/jobs/{job_id}/logs")
async def logs(job_id: str, db: DB, principal: Auth):
    doc = await service.get_job(db, principal, job_id)
    rows = await repo(db, principal, "automation_logs").find(
        {"jobId": doc["_id"]}, [("createdAt", 1), ("_id", 1)], limit=500
    )
    return {"items": serialize(rows)}


@router.post("/jobs/{job_id}/retry")
async def retry(job_id: str, db: DB, principal: Editor, request: Request):
    doc = await service.retry(db, request.app.state.redis, principal, job_id)
    await audit(db, principal, "job.retry", doc["propertyCode"], doc["_id"])
    return job_view(doc)


@router.post("/jobs/{job_id}/not-published")
async def not_published(job_id: str, db: DB, principal: Editor, request: Request):
    doc = await service.not_published(db, request.app.state.redis, principal, job_id)
    await audit(db, principal, "job.confirmed_not_published", doc["propertyCode"], doc["_id"])
    return job_view(doc)


@router.post("/jobs/{job_id}/cancel")
async def cancel(job_id: str, db: DB, principal: Editor, request: Request):
    doc = await service.cancel(db, request.app.state.redis, principal, job_id)
    await audit(db, principal, "job.cancel", doc["propertyCode"], doc["_id"])
    return job_view(doc)


@router.post("/jobs/{job_id}/verify-complete")
async def verify_complete(job_id: str, db: DB, principal: Editor, request: Request):
    doc = await service.verification_done(db, request.app.state.redis, principal, job_id)
    await audit(db, principal, "job.verification_confirmed", doc["propertyCode"], doc["_id"])
    return job_view(doc)


@router.post("/jobs/{job_id}/challenge")
async def answer_challenge(job_id: str, body: ChallengeIn, db: DB, principal: Editor):
    doc = await service.answer_challenge(db, principal, job_id, body.answer)
    await audit(db, principal, "job.captcha_answered", doc["propertyCode"], doc["_id"])
    return job_view(doc)


@router.get("/listings")
async def listings(
    db: DB, principal: Auth, number: int = Query(1, alias="page", ge=1),
    pageSize: int = Query(20, ge=1, le=100),
):
    repository = repo(db, principal, "published_listings")
    query: dict = {"status": "active"}
    if principal.role == Role.AGENT:
        mine = await properties_repo(db, principal).find(
            visible_to(principal), projection={"_id": 1}
        )
        query["propertyId"] = {"$in": [p["_id"] for p in mine]}
    docs = await repository.find(query, [("publishedAt", -1)], (number - 1) * pageSize, pageSize)
    return page(serialize(docs), await repository.count(query), number, pageSize)


@router.post("/listings/{listing_id}/actions", status_code=201)
async def listing_action(
    listing_id: str, body: ListingActionIn, db: DB, principal: Editor, request: Request
):
    campaign = await service.listing_action(
        db, request.app.state.redis, principal, listing_id, body.action
    )
    await audit(db, principal, f"listing.{body.action}", campaign["name"], campaign["_id"])
    return serialize(campaign)


@router.put("/listings/auto-renew")
async def auto_renew_all(body: AutoRenewIn, db: DB, principal: Editor):
    changed = await service.set_auto_renew(db, principal, body.enabled)
    await audit(db, principal, "listing.auto_renew", f"all={body.enabled} ({changed})")
    return {"changed": changed}


@router.put("/listings/{listing_id}/auto-renew")
async def auto_renew(listing_id: str, body: AutoRenewIn, db: DB, principal: Editor):
    await service.set_auto_renew(db, principal, body.enabled, listing_id)
    await audit(db, principal, "listing.auto_renew", f"{listing_id}={body.enabled}")
    return {"enabled": body.enabled}
