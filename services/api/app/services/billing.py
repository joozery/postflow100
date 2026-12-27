"""Monthly membership paid by bank transfer / PromptPay, confirmed by a platform admin."""

import hashlib
import uuid
from datetime import timedelta

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.database.mongo import Database, Doc, now, serialize
from app.errors import ApiError, not_found
from app.security.auth import Principal
from app.services import slipcheck
from app.services.images import FORMATS, inspect_image
from app.services.plans import paid
from app.services.storage import get_private_storage

PLAN_CODE = "monthly"
PAYMENT_SETTING = "payment"
MAX_SLIP_BYTES = 5 * 1024 * 1024


async def is_active(db: Database, organization_id: ObjectId) -> bool:
    return bool(await db.subscriptions.find_one(paid(organization_id)))


async def has_admin(db: Database, organization_id: ObjectId) -> bool:
    admins = await db.users.distinct("_id", {"isSuperAdmin": True})
    return bool(await db.memberships.find_one(
        {"organizationId": organization_id, "userId": {"$in": admins}, "deletedAt": None}
    ))


async def may_run(db: Database, organization_id: ObjectId) -> bool:
    """Paid, or an organization that the platform admin belongs to."""
    return await is_active(db, organization_id) or await has_admin(db, organization_id)


async def plan(db: Database) -> Doc:
    doc = await db.subscription_plans.find_one({"code": PLAN_CODE})
    if not doc:
        raise ApiError(500, "PLAN_MISSING", "Subscription plan is not configured")
    return doc


async def coupon(db: Database, code: str) -> Doc | None:
    """A code that is switched on and not past its end date. Case does not matter."""
    code = code.strip().upper()
    if not code:
        return None
    return await db.coupons.find_one({
        "code": code, "active": True,
        "$or": [{"expiresAt": None}, {"expiresAt": {"$gt": now()}}],
    })


def priced(options: list[dict], found: Doc | None) -> list[dict]:
    """A coupon sets the price of a month; it never makes a package dearer."""
    if not found:
        return options
    return [
        {**o, "priceThb": min(o["priceThb"], found["monthlyPriceThb"] * o["months"]),
         "fullPriceThb": o["priceThb"]} if o["months"] else o
        for o in options
    ]


async def payment_info(db: Database) -> dict:
    doc = await db.system_settings.find_one({"key": PAYMENT_SETTING})
    return doc["value"] if doc else {}


def view(payment: Doc, with_slip: bool = False) -> dict:
    data = serialize({k: v for k, v in payment.items() if k != "slipKey"})
    if with_slip:
        data["slipUrl"] = get_private_storage().url(payment["slipKey"])
    return data


async def submit(
    db: Database, principal: Principal, data: bytes, content_type: str, months: int, code: str = "",
) -> dict:
    if await db.subscriptions.find_one(
        {"organizationId": principal.organization_id, "suspendedAt": {"$ne": None}}
    ):
        raise ApiError(403, "SUSPENDED", "This account is suspended. Contact support")
    if len(data) > MAX_SLIP_BYTES:
        raise ApiError(422, "FILE_TOO_LARGE", "The slip is larger than 5 MB")
    if content_type not in FORMATS or not inspect_image(data, content_type):
        raise ApiError(422, "INVALID_IMAGE", "Attach the slip as a JPG, PNG or WebP image")
    # Only the length and the code come from the client; price and days come from the server.
    found = await coupon(db, code)
    if code.strip() and not found:
        raise ApiError(422, "COUPON_INVALID", "This coupon cannot be used")
    offered = priced((await plan(db))["options"], found)
    option = next((o for o in offered if o["months"] == months), None)
    if not option:
        raise ApiError(422, "VALIDATION_ERROR", "Choose one of the offered packages")
    # Our own guard comes first: it needs no API call and works when Slip2Go is down.
    digest = hashlib.sha256(data).hexdigest()
    if await db.payments.find_one({"slipHash": digest}):
        raise ApiError(409, "SLIP_DUPLICATE", "This slip was already used")
    info = await payment_info(db)
    checked = await slipcheck.check(
        data, content_type, info.get("accountNumber", ""), option["priceThb"]
    )
    if checked.outcome == "refused":
        raise ApiError(422, slipcheck.REFUSED[checked.code], "This slip cannot be accepted")
    key = f"slips/{principal.organization_id}/{uuid.uuid4().hex}.{FORMATS[content_type].lower()}"
    await get_private_storage().put(key, data, content_type)
    stamp = now()
    payment: Doc = {
        "organizationId": principal.organization_id, "planCode": PLAN_CODE,
        # The admin compares the amount with the slip.
        "months": months, "amountThb": option["priceThb"], "days": option["days"],
        "slipKey": key, "slipHash": digest, "slipCheck": checked.code,
        "coupon": found["code"] if found else None,
        # Unique, so one transfer can never pay twice. Absent when unknown.
        **({"transRef": checked.trans_ref} if checked.trans_ref else {}),
        "status": "pending", "submittedBy": principal.user_id, "reviewedAt": None,
        "createdAt": stamp, "updatedAt": stamp,
    }
    try:
        payment["_id"] = (await db.payments.insert_one(payment)).inserted_id
    except DuplicateKeyError as exc:
        await get_private_storage().delete(key)
        if await db.payments.find_one({"$or": [
            {"slipHash": digest}, {"transRef": checked.trans_ref or digest},
        ]}):
            raise ApiError(409, "SLIP_DUPLICATE", "This slip was already used") from exc
        raise ApiError(409, "PAYMENT_PENDING", "A payment is already waiting for review") from exc
    if checked.outcome == "approved":
        payment = await review(db, None, payment["_id"], True)
    return view(payment)


async def review(
    db: Database, reviewer: ObjectId | None, payment_id: ObjectId, approve: bool
) -> Doc:
    # The atomic pending -> reviewed step means a double click cannot add two months.
    payment = await db.payments.find_one_and_update(
        {"_id": payment_id, "status": "pending"},
        {"$set": {"status": "approved" if approve else "rejected", "reviewedAt": now(),
                  "reviewedBy": reviewer,  # None = verified automatically
                   "updatedAt": now()}},
        return_document=ReturnDocument.AFTER,
    )
    if not payment:
        raise not_found("Pending payment")
    if approve:
        org = payment["organizationId"]
        sub = await db.subscriptions.find_one({"organizationId": org})
        start = max((sub or {}).get("currentPeriodEnd") or now(), now())
        await db.subscriptions.update_one(
            {"organizationId": org},
            {"$set": {"planCode": PLAN_CODE, "status": "active", "updatedAt": now(),
                      "currentPeriodEnd": start + timedelta(days=payment["days"])},
             "$setOnInsert": {"createdAt": now()}},
            upsert=True,
        )
    return payment
