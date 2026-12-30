import uuid

from fastapi import APIRouter, Query

from app.database.mongo import now, serialize
from app.errors import ApiError
from app.models.enums import Role
from app.repositories.tenant import oid
from app.schemas.common import page
from app.schemas.inputs import (
    MemberIn,
    MemberPatch,
    OrganizationIn,
    OrganizationLogoCompleteIn,
    PresignIn,
    ReadIn,
    SavedContactIn,
)
from app.security.auth import DB, Auth, Editor, Owner, repo
from app.security.crypto import decrypt_json, encrypt_json
from app.services import auth as auth_service
from app.services import images as image_service
from app.services.activity import audit
from app.services.plans import ensure_capacity, plan_for, usage
from app.services.storage import get_storage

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
    memberships = repo(db, principal, "memberships")
    await memberships.update({"_id": member["_id"]}, {}, ["contact", "nationalId"])
    await memberships.soft_delete({"_id": member["_id"]})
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


def _contact_context(member: dict) -> str:
    return f"{member['organizationId']}:contact:{member['_id']}"


def _saved_contact(member: dict) -> dict:
    """The national ID itself never leaves the server, only its last digits."""
    sealed = member.get("nationalId")
    digits = decrypt_json(sealed, _contact_context(member))["nationalId"] if sealed else ""
    return {"contact": member.get("contact"), "nationalIdEnding": digits[-4:]}


@router.get("/contact")
async def saved_contact(db: DB, principal: Editor):
    """This person's own contact details, filled in on every new property."""
    return _saved_contact(await repo(db, principal, "memberships").find_one(
        {"userId": principal.user_id}))


@router.patch("/contact")
async def save_contact(body: SavedContactIn, db: DB, principal: Editor):
    memberships = repo(db, principal, "memberships")
    member = await memberships.find_one({"userId": principal.user_id})
    change: dict = {}
    if body.contact is not None:
        change["contact"] = body.contact.model_dump()
    if body.nationalId:
        change["nationalId"] = encrypt_json(
            {"nationalId": body.nationalId}, _contact_context(member))
    member = await memberships.update(
        {"_id": member["_id"]}, change, ["nationalId"] if body.nationalId == "" else None)
    await audit(db, principal, "contact.save")
    return _saved_contact(member)


@router.get("/organization")
async def organization(db: DB, principal: Auth):
    return serialize(await db.organizations.find_one({"_id": principal.organization_id}))


@router.patch("/organization", status_code=204)
async def rename(body: OrganizationIn, db: DB, principal: Owner):
    await db.organizations.update_one(
        {"_id": principal.organization_id}, {"$set": {"name": body.name, "updatedAt": now()}}
    )
    await audit(db, principal, "organization.rename", body.name)


@router.post("/organization/logo/presign")
async def organization_logo_presign(body: PresignIn, principal: Owner):
    if body.size > 5 * 1024 * 1024:
        raise ApiError(422, "FILE_TOO_LARGE", "Logo must be 5 MB or smaller")
    extension = image_service.FORMATS[body.contentType].lower()
    key = f"{principal.organization_id}/brand/logo-{uuid.uuid4().hex}.{extension}"
    return {"key": key, **get_storage().upload_target(key, body.contentType, body.size)}


@router.post("/organization/logo/complete")
async def organization_logo_complete(
    body: OrganizationLogoCompleteIn, db: DB, principal: Owner,
):
    prefix = f"{principal.organization_id}/brand/logo-"
    ext = body.key.rsplit(".", 1)[-1]
    if not body.key.startswith(prefix) or ext not in {"jpeg", "png", "webp"}:
        raise ApiError(422, "INVALID_IMAGE", "Invalid organization logo")
    storage = get_storage()
    try:
        data = await storage.get(body.key)
        size = await storage.size(body.key)
    except Exception as exc:
        raise ApiError(422, "INVALID_IMAGE", "Logo upload was not found") from exc
    content_type = {"jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"}[ext]
    if size > 5 * 1024 * 1024 or not image_service.inspect_image(data, content_type):
        await storage.delete(body.key)
        raise ApiError(422, "INVALID_IMAGE", "Logo must be a valid PNG, JPEG or WebP image")
    organization = await db.organizations.find_one({"_id": principal.organization_id})
    await db.organizations.update_one(
        {"_id": principal.organization_id},
        {"$set": {"logoKey": body.key, "updatedAt": now()}},
    )
    if old_key := (organization or {}).get("logoKey"):
        if old_key != body.key:
            await storage.delete(old_key)
    await audit(db, principal, "organization.logo")
    return {"logoUrl": storage.url(body.key)}


@router.delete("/organization/logo", status_code=204)
async def organization_logo_remove(db: DB, principal: Owner):
    organization = await db.organizations.find_one({"_id": principal.organization_id})
    await db.organizations.update_one(
        {"_id": principal.organization_id},
        {"$unset": {"logoKey": ""}, "$set": {"updatedAt": now()}},
    )
    if old_key := (organization or {}).get("logoKey"):
        await get_storage().delete(old_key)
    await audit(db, principal, "organization.logo.remove")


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
