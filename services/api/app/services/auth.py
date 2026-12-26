from datetime import timedelta

from bson import ObjectId

from app.config import get_settings
from app.database.mongo import Database, Doc, now
from app.errors import ApiError
from app.security.passwords import DUMMY_HASH, hash_password, verify_password


async def create_user(db: Database, email: str, password: str, name: str) -> Doc:
    email = email.lower()
    if await db.users.find_one({"email": email}):
        raise ApiError(409, "EMAIL_TAKEN", "This e-mail is already registered")
    stamp = now()
    user: Doc = {
        "email": email, "name": name, "passwordHash": hash_password(password),
        "isSuperAdmin": False, "disabledAt": None, "createdAt": stamp, "updatedAt": stamp,
    }
    user["_id"] = (await db.users.insert_one(user)).inserted_id
    await db.auth_accounts.insert_one({
        "userId": user["_id"], "provider": "credentials", "providerAccountId": email,
        "createdAt": stamp, "updatedAt": stamp,
    })
    return user


async def add_membership(db: Database, organization_id: ObjectId, user_id: ObjectId, role: str):
    stamp = now()
    await db.memberships.update_one(
        {"organizationId": organization_id, "userId": user_id},
        {"$set": {"role": role, "deletedAt": None, "updatedAt": stamp},
         "$setOnInsert": {"createdAt": stamp}},
        upsert=True,
    )


async def register(db: Database, body) -> Doc:
    user = await create_user(db, body.email, body.password, body.name)
    stamp = now()
    organization_id = (await db.organizations.insert_one(
        {"name": body.organizationName, "createdAt": stamp, "updatedAt": stamp}
    )).inserted_id
    await add_membership(db, organization_id, user["_id"], "owner")
    await db.subscriptions.insert_one({
        "organizationId": organization_id, "planCode": "monthly",
        "status": "inactive", "currentPeriodEnd": None,
        "createdAt": stamp, "updatedAt": stamp,
    })
    return user


async def login(db: Database, email: str, password: str) -> tuple[Doc, Doc]:
    invalid = ApiError(401, "INVALID_CREDENTIALS", "Wrong e-mail or password")
    user = await db.users.find_one({"email": email.lower(), "disabledAt": None})
    if not verify_password(user["passwordHash"] if user else DUMMY_HASH, password) or not user:
        raise invalid
    member = await db.memberships.find_one({"userId": user["_id"], "deletedAt": None})
    if not member:
        raise invalid
    stamp = now()
    session: Doc = {
        "userId": user["_id"], "organizationId": member["organizationId"], "revokedAt": None,
        "expiresAt": stamp + timedelta(days=get_settings().session_ttl_days),
        "createdAt": stamp, "updatedAt": stamp,
    }
    session["_id"] = (await db.auth_sessions.insert_one(session)).inserted_id
    return user, session


async def revoke_sessions(db: Database, user_id: ObjectId, keep: ObjectId | None = None) -> None:
    query: Doc = {"userId": user_id, "revokedAt": None}
    if keep:
        query["_id"] = {"$ne": keep}
    await db.auth_sessions.update_many(query, {"$set": {"revokedAt": now(), "updatedAt": now()}})
