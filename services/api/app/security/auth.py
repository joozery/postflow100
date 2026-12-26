"""Request authentication and role checks."""

import hmac
from dataclasses import dataclass
from typing import Annotated

import jwt
from bson import ObjectId
from fastapi import Depends, Header, Request

from app.config import get_settings
from app.database.mongo import Database, now
from app.errors import ApiError, forbidden
from app.models.enums import Role
from app.repositories.tenant import TenantRepository
from app.security.tokens import decode_access_token


@dataclass(frozen=True)
class Principal:
    user_id: ObjectId
    organization_id: ObjectId
    session_id: ObjectId
    role: Role
    is_super_admin: bool
    name: str
    email: str


def get_db(request: Request) -> Database:
    return request.app.state.db


DB = Annotated[Database, Depends(get_db)]


async def principal_from_token(db: Database, token: str) -> Principal:
    unauthorized = ApiError(401, "UNAUTHORIZED", "Sign in again")
    try:
        claims = decode_access_token(token)
        user_id, session_id = ObjectId(claims["sub"]), ObjectId(claims["sid"])
    except (jwt.PyJWTError, TypeError, ValueError) as exc:
        raise unauthorized from exc
    session = await db.auth_sessions.find_one(
        {"_id": session_id, "userId": user_id, "revokedAt": None, "expiresAt": {"$gt": now()}}
    )
    user = await db.users.find_one({"_id": user_id, "disabledAt": None})
    if not session or not user:
        raise unauthorized
    member = await db.memberships.find_one(
        {"organizationId": session["organizationId"], "userId": user_id, "deletedAt": None}
    )
    if not member:
        raise unauthorized
    return Principal(
        user_id, session["organizationId"], session_id, Role(member["role"]),
        bool(user.get("isSuperAdmin")), user["name"], user["email"],
    )


async def current_principal(
    request: Request, db: DB, authorization: str = Header("")
) -> Principal:
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise ApiError(401, "UNAUTHORIZED", "Missing access token")
    principal = await principal_from_token(db, token)
    await require_membership(db, principal, request.url.path)
    return principal


# Reachable without a paid membership, so people can sign in, pay and sign out.
OPEN_PATHS = ("/api/v1/auth/", "/api/v1/billing", "/api/v1/notifications", "/api/v1/admin/")


async def require_membership(db: Database, principal: Principal, path: str) -> None:
    if principal.is_super_admin or path.startswith(OPEN_PATHS):
        return
    paid = await db.subscriptions.find_one(
        {"organizationId": principal.organization_id, "currentPeriodEnd": {"$gt": now()}}
    )
    if not paid:
        raise ApiError(402, "SUBSCRIPTION_REQUIRED", "A paid membership is required")


Auth = Annotated[Principal, Depends(current_principal)]


def require(*roles: Role):
    async def check(principal: Auth) -> Principal:
        if principal.role not in roles:
            raise forbidden()
        return principal

    return Depends(check)


Owner = Annotated[Principal, require(Role.OWNER)]
Editor = Annotated[Principal, require(Role.OWNER, Role.AGENT)]


async def super_admin(principal: Auth) -> Principal:
    if not principal.is_super_admin:
        raise forbidden()
    return principal


SuperAdmin = Annotated[Principal, Depends(super_admin)]


def internal_only(x_internal_secret: str = Header("")) -> None:
    if not hmac.compare_digest(x_internal_secret, get_settings().internal_api_secret):
        raise forbidden()


def repo(db: Database, principal: Principal, collection: str) -> TenantRepository:
    return TenantRepository(db[collection], principal.organization_id)
