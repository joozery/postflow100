from fastapi import APIRouter, Depends, Request

from app.database.mongo import now
from app.errors import ApiError
from app.schemas.inputs import LoginIn, PasswordIn, RegisterIn
from app.security.auth import DB, Auth, internal_only
from app.security.passwords import hash_password, verify_password
from app.services import auth as service
from app.services.billing import is_active
from app.services.plans import plan_for
from app.services.storage import get_storage

router = APIRouter(prefix="/auth", tags=["auth"])


async def _throttle(request: Request, key: str, limit: int, window: int) -> None:
    redis = request.app.state.redis
    count = await redis.incr(f"throttle:{key}")
    if count == 1:
        await redis.expire(f"throttle:{key}", window)
    if count > limit:
        raise ApiError(429, "TOO_MANY_ATTEMPTS", "Too many attempts, try again later")


@router.post("/register", status_code=201, dependencies=[Depends(internal_only)])
async def register(body: RegisterIn, db: DB, request: Request):
    await _throttle(request, f"register:{body.email.lower()}", 5, 600)
    user = await service.register(db, body)
    return {"userId": str(user["_id"])}


@router.post("/login", dependencies=[Depends(internal_only)])
async def login(body: LoginIn, db: DB, request: Request):
    await _throttle(request, f"login:{body.email.lower()}", 10, 300)
    user, session = await service.login(db, body.email, body.password)
    return {"userId": str(user["_id"]), "sessionId": str(session["_id"]),
            "name": user["name"], "email": user["email"]}


@router.post("/logout", status_code=204)
async def logout(db: DB, principal: Auth):
    await db.auth_sessions.update_one(
        {"_id": principal.session_id}, {"$set": {"revokedAt": now()}}
    )


@router.get("/me")
async def me(db: DB, principal: Auth):
    organization = await db.organizations.find_one({"_id": principal.organization_id})
    plan = await plan_for(db, principal.organization_id)
    return {
        "id": str(principal.user_id), "name": principal.name, "email": principal.email,
        "role": principal.role.value, "isSuperAdmin": principal.is_super_admin,
        "organization": {"id": str(principal.organization_id),
                         "name": organization["name"] if organization else "",
                         "logoUrl": get_storage().url(organization["logoKey"])
                         if organization and organization.get("logoKey") else None},
        "plan": plan["name"],
        "subscriptionActive": principal.is_super_admin
        or await is_active(db, principal.organization_id),
    }


@router.post("/password", status_code=204)
async def change_password(body: PasswordIn, db: DB, principal: Auth, request: Request):
    await _throttle(request, f"password:{principal.user_id}", 5, 300)
    user = await db.users.find_one({"_id": principal.user_id})
    if not user or not verify_password(user["passwordHash"], body.currentPassword):
        raise ApiError(422, "WRONG_PASSWORD", "The current password is wrong")
    await db.users.update_one(
        {"_id": principal.user_id},
        {"$set": {"passwordHash": hash_password(body.newPassword), "updatedAt": now()}},
    )
    await service.revoke_sessions(db, principal.user_id, keep=principal.session_id)
