import asyncio

from fastapi import APIRouter, Query, Request

from app.database.mongo import now, serialize
from app.errors import ApiError, not_found
from app.models.enums import Role
from app.repositories.tenant import oid
from app.schemas.common import page
from app.schemas.inputs import MemberIn, MemberPatch, OrganizationIn, PlanIn, ReadIn
from app.security.auth import DB, Auth, Owner, SuperAdmin, repo
from app.services import auth as auth_service
from app.services.activity import audit
from app.services.plans import ensure_capacity, plan_for, usage

router = APIRouter(tags=["management"])


@router.get("/team")
async def team(db: DB, principal: Auth):
    """Owners see everything; others get names only (for display and assignment)."""
    members = await repo(db, principal, "memberships").find(sort=[("createdAt", 1)])
    users = {u["_id"]: u async for u in db.users.find(
        {"_id": {"$in": [m["userId"] for m in members]}}, {"name": 1, "email": 1}
    )}
    owner = principal.role == Role.OWNER
    return {"items": [
        {"id": str(m["_id"]), "userId": str(m["userId"]), "role": m["role"],
         "name": users.get(m["userId"], {}).get("name", ""),
         "email": users.get(m["userId"], {}).get("email", "") if owner else ""}
        for m in members
    ]}


@router.post("/team", status_code=201)
async def add_member(body: MemberIn, db: DB, principal: Owner):
    await ensure_capacity(db, principal.organization_id, "members")
    user = await auth_service.create_user(db, body.email, body.password, body.name)
    await auth_service.add_membership(db, principal.organization_id, user["_id"], body.role)
    await audit(db, principal, "team.add", body.email)
    return {"userId": str(user["_id"])}


async def _other_member(db: DB, principal: Owner, member_id: str) -> dict:
    member = await repo(db, principal, "memberships").get(member_id, what="Member")
    if member["userId"] == principal.user_id:
        # This also guarantees that an organization always keeps one owner.
        raise ApiError(422, "SELF_CHANGE", "You cannot change your own membership")
    return member


@router.patch("/team/{member_id}", status_code=204)
async def change_role(member_id: str, body: MemberPatch, db: DB, principal: Owner):
    member = await _other_member(db, principal, member_id)
    await repo(db, principal, "memberships").update({"_id": member["_id"]}, {"role": body.role})
    await audit(db, principal, "team.role", body.role, member["_id"])


@router.delete("/team/{member_id}", status_code=204)
async def remove_member(member_id: str, db: DB, principal: Owner):
    member = await _other_member(db, principal, member_id)
    await repo(db, principal, "memberships").soft_delete({"_id": member["_id"]})
    await repo(db, principal, "properties").update_many(
        {"assignedAgentId": member["userId"]}, {"assignedAgentId": None}
    )
    await auth_service.revoke_sessions(db, member["userId"])
    # Single-organization accounts: free the e-mail address for later re-invitation.
    await db.users.update_one(
        {"_id": member["userId"]},
        {"$set": {"disabledAt": now(), "email": f"removed+{member['userId']}@invalid"}},
    )
    await db.auth_accounts.delete_many({"userId": member["userId"]})
    await audit(db, principal, "team.remove", member_id, member["_id"])


@router.get("/organization")
async def organization(db: DB, principal: Auth):
    return serialize(await db.organizations.find_one({"_id": principal.organization_id}))


@router.patch("/organization", status_code=204)
async def rename(body: OrganizationIn, db: DB, principal: Owner):
    await db.organizations.update_one(
        {"_id": principal.organization_id}, {"$set": {"name": body.name, "updatedAt": now()}}
    )
    await audit(db, principal, "organization.rename", body.name)


@router.get("/subscription")
async def subscription(db: DB, principal: Auth):
    plans = await db.subscription_plans.find({}, {"_id": 0}).sort("order", 1).to_list()
    return {
        "current": (await plan_for(db, principal.organization_id))["code"],
        "usage": await usage(db, principal.organization_id),
        "plans": serialize(plans),
    }


@router.get("/activity")
async def activity(
    db: DB, principal: Owner, number: int = Query(1, alias="page", ge=1),
    pageSize: int = Query(30, ge=1, le=100),
):
    repository = repo(db, principal, "audit_logs")
    docs = await repository.find(None, [("createdAt", -1)], (number - 1) * pageSize, pageSize)
    return page(serialize(docs), await repository.count(), number, pageSize)


@router.get("/notifications")
async def notifications(db: DB, principal: Auth, limit: int = Query(20, ge=1, le=100)):
    repository = repo(db, principal, "notifications")
    mine = {"userId": principal.user_id}
    docs = await repository.find(mine, [("createdAt", -1)], limit=limit)
    return {"items": serialize(docs),
            "unread": await repository.count({**mine, "readAt": None})}


@router.post("/notifications/read", status_code=204)
async def read(body: ReadIn, db: DB, principal: Auth):
    query: dict = {"userId": principal.user_id, "readAt": None}
    if body.ids is not None:
        query["_id"] = {"$in": [oid(i) for i in body.ids]}
    await repo(db, principal, "notifications").update_many(query, {"readAt": now()})


@router.get("/admin/overview")
async def overview(db: DB, principal: SuperAdmin, request: Request):
    from automation.workers.celery_app import celery_app

    def ping() -> list[str]:
        try:
            return sorted(n for reply in celery_app.control.ping(timeout=1) for n in reply)
        except Exception:
            return []

    orgs = await db.organizations.find().sort("createdAt", -1).limit(100).to_list()
    subs = {s["organizationId"]: s["planCode"] async for s in db.subscriptions.find()}
    jobs = await (await db.publishing_jobs.aggregate(
        [{"$group": {"_id": "$status", "n": {"$sum": 1}}}]
    )).to_list()
    await db.command("ping")
    return {
        "organizations": [{**serialize(o), "planCode": subs.get(o["_id"], "free")} for o in orgs],
        "plans": [p["code"] async for p in db.subscription_plans.find().sort("order", 1)],
        "users": await db.users.count_documents({"disabledAt": None}),
        "jobs": {r["_id"]: r["n"] for r in jobs},
        "health": {"mongodb": True, "redis": bool(await request.app.state.redis.ping()),
                   "workers": await asyncio.to_thread(ping)},
    }


@router.patch("/admin/organizations/{organization_id}/plan", status_code=204)
async def set_plan(organization_id: str, body: PlanIn, db: DB, principal: SuperAdmin):
    org = oid(organization_id, "Organization")
    if not await db.organizations.find_one({"_id": org}):
        raise not_found("Organization")
    if not await db.subscription_plans.find_one({"code": body.planCode}):
        raise not_found("Plan")
    await db.subscriptions.update_one(
        {"organizationId": org},
        {"$set": {"planCode": body.planCode, "status": "active", "updatedAt": now()},
         "$setOnInsert": {"createdAt": now()}},
        upsert=True,
    )
    await audit(db, principal, "admin.set_plan", f"{organization_id}:{body.planCode}")
