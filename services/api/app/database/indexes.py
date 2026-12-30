"""Collections, indexes and schema validators."""

from pymongo import ASCENDING as ASC
from pymongo import DESCENDING as DESC
from pymongo import IndexModel
from pymongo.errors import CollectionInvalid

from app.database.mongo import Database
from app.models.enums import JOB_STATUSES, PROPERTY_STATUSES, ROLES

ORG = "organizationId"
NOT_DELETED = {"deletedAt": {"$type": "null"}}


def ix(*keys: str, **options) -> IndexModel:
    spec = [(k.lstrip("-"), DESC if k.startswith("-") else ASC) for k in keys]
    return IndexModel(spec, **options)


ORG_STATUS = (ORG, "status")
ORG_CREATED = (ORG, "-createdAt")

INDEXES: dict[str, list[IndexModel]] = {
    "users": [ix("email", unique=True)],
    "organizations": [ix("name")],
    "memberships": [ix(ORG, "userId", unique=True), ix("userId")],
    "auth_accounts": [ix("provider", "providerAccountId", unique=True), ix("userId")],
    "auth_sessions": [ix("userId"), ix("expiresAt", expireAfterSeconds=0)],
    "properties": [
        ix(ORG, "code", unique=True, partialFilterExpression=NOT_DELETED),
        ix(*ORG_STATUS),
        ix(*ORG_CREATED),
        ix(ORG, "assignedAgentId"),
    ],
    "property_categories": [ix(ORG, "name", unique=True)],
    "property_images": [ix(ORG, "propertyId", "order")],
    "shortlists": [ix("token", unique=True), ix(*ORG_CREATED)],
    "shortlist_views": [ix("shortlistId", "visitorId", unique=True), ix(ORG, "shortlistId")],
    "websites": [ix("key", unique=True)],
    "website_capabilities": [ix("websiteKey", "capability", unique=True)],
    "website_accounts": [
        ix(ORG, "websiteKey", "label", unique=True, partialFilterExpression=NOT_DELETED),
        ix(*ORG_STATUS),
    ],
    "publishing_campaigns": [ix(*ORG_CREATED), ix(*ORG_STATUS)],
    "publishing_jobs": [
        ix("idempotencyKey", unique=True),
        ix("activeKey", unique=True, sparse=True),
        ix("campaignId", "status"),
        ix("scheduledAt", "status"),
        ix(*ORG_STATUS),
        ix(*ORG_CREATED),
        ix("propertyId", "websiteKey"),
        ix("autoRenew", "autoRenewAt"),
        ix("-createdAt"),
    ],
    "published_listings": [
        ix(ORG, "propertyId", "websiteAccountId", unique=True,
           partialFilterExpression={"status": "active"}),
        ix("propertyId", "websiteKey"),
        ix(*ORG_STATUS),
        ix(*ORG_CREATED),
    ],
    "schedules": [ix("scheduledAt", "status"), ix(ORG, "campaignId")],
    "automation_logs": [ix("jobId", "createdAt"), ix(*ORG_CREATED)],
    "notifications": [ix(ORG, "userId", "-createdAt")],
    "subscriptions": [ix(ORG, unique=True)],
    "coupons": [IndexModel([("code", 1)], unique=True)],
    "payments": [
        ix(ORG, "-createdAt"), ix("status", "createdAt"),
        ix("transRef", unique=True, partialFilterExpression={"transRef": {"$type": "string"}}),
        ix("slipHash", unique=True, partialFilterExpression={"slipHash": {"$type": "string"}}),
        ix(ORG, name="one_pending", unique=True, partialFilterExpression={"status": "pending"}),
    ],
    "subscription_plans": [ix("code", unique=True)],
    "audit_logs": [ix(*ORG_CREATED), ix("-createdAt")],
    "system_settings": [ix("key", unique=True)],
    "demo_remote_listings": [ix("idempotencyKey", unique=True)],
}

_TENANT = {ORG: {"bsonType": "objectId"}, "createdAt": {"bsonType": "date"},
           "updatedAt": {"bsonType": "date"}}


def _schema(required: list[str], **props) -> dict:
    return {"$jsonSchema": {"bsonType": "object", "required": required, "properties": props}}


def _tenant_schema(required: list[str], **props) -> dict:
    return _schema([ORG, "createdAt", "updatedAt", *required], **_TENANT, **props)


VALIDATORS: dict[str, dict] = {
    "users": _schema(["email", "passwordHash", "name"], email={"bsonType": "string"}),
    "memberships": _tenant_schema(["userId", "role"], role={"enum": list(ROLES)}),
    "properties": _tenant_schema(["code", "status"], status={"enum": list(PROPERTY_STATUSES)}),
    "publishing_jobs": _tenant_schema(
        ["status", "idempotencyKey", "propertyId", "websiteAccountId"],
        status={"enum": list(JOB_STATUSES)},
    ),
    "website_accounts": _tenant_schema(["websiteKey", "label"]),
}


async def ensure_schema(db: Database) -> None:
    existing = set(await db.list_collection_names())
    for name, models in INDEXES.items():
        if name not in existing:
            try:
                await db.create_collection(name)
            except CollectionInvalid:
                pass  # created concurrently
        if name in VALIDATORS:
            await db.command("collMod", name, validator=VALIDATORS[name])
        await db[name].create_indexes(models)
