"""The platform owner's back office. Every route needs a super admin."""

import asyncio
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request
from pydantic import AwareDatetime, Field, field_validator

from app.database.mongo import now, serialize
from app.errors import ApiError, not_found
from app.repositories.tenant import oid
from app.schemas.common import Schema, page
from app.security.auth import DB, SuperAdmin
from app.services import admin as service
from app.services import billing
from app.services.activity import audit, notify

router = APIRouter(prefix="/admin", tags=["admin"])
Number = Query(1, alias="page", ge=1)
Day = Annotated[date, Field(ge=date(2020, 1, 1), le=date(2100, 1, 1))]


class CustomerPatch(Schema):
    endsAt: AwareDatetime | None = None
    suspended: bool | None = None
    planCode: str | None = None


class PaymentInfoIn(Schema):
    accountName: str = Field(min_length=1, max_length=120)
    promptpayId: str = Field("", max_length=20)
    bankCode: str = Field("", pattern="^[a-z]{0,10}$")
    accountNumber: str = Field("", max_length=30)


class Package(Schema):
    months: int = Field(ge=0, le=60)  # 0 = a trial
    days: int = Field(ge=1, le=2000)
    priceThb: int = Field(ge=0, le=1_000_000)


class PackagesIn(Schema):
    options: list[Package] = Field(min_length=1, max_length=8)

    @field_validator("options")
    @classmethod
    def once(cls, options: list[Package]) -> list[Package]:
        # A payment names its package by the number of months.
        if len({o.months for o in options}) != len(options):
            raise ValueError("Each package needs a different number of months")
        return sorted(options, key=lambda o: o.months)


class CouponIn(Schema):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{3,40}$")
    monthlyPriceThb: int = Field(ge=0, le=1_000_000)
    expiresAt: AwareDatetime | None = None


class CouponPatch(Schema):
    active: bool


@router.get("/overview")
async def overview(db: DB, principal: SuperAdmin):
    from app.routers.dashboard import by_day

    data, daily = await asyncio.gather(service.overview(db), by_day(
        lambda pipeline: service.rows(db.publishing_jobs, pipeline), {"deletedAt": None}, 14))
    return {**data, "daily": daily}


@router.get("/health")
async def health(db: DB, principal: SuperAdmin, request: Request):
    from automation.workers.celery_app import celery_app

    def ping() -> list[str]:
        try:
            return sorted(n for reply in celery_app.control.ping(timeout=1) for n in reply)
        except Exception:
            return []

    async def answers(check) -> bool:
        try:
            return bool(await check)
        except Exception:
            return False

    mongodb, redis, workers = await asyncio.gather(
        answers(db.command("ping")), answers(request.app.state.redis.ping()),
        asyncio.to_thread(ping))
    return {"mongodb": mongodb, "redis": redis, "workers": len(workers)}


@router.get("/customers")
async def customers(
    db: DB, principal: SuperAdmin, q: str = Query("", max_length=100),
    state: Literal["", "active", "expiring", "expired", "unpaid", "suspended"] = "",
    sort: Literal["newest", "urgent"] = "newest",
    number: int = Number, pageSize: int = Query(20, ge=1, le=100),
):
    return await service.customers(db, q.strip(), state, number, pageSize, sort)


@router.get("/customers/{customer_id}")
async def customer(customer_id: str, db: DB, principal: SuperAdmin):
    found = await service.customer(db, oid(customer_id, "Organization"))
    if not found:
        raise not_found("Organization")
    plans = await db.subscription_plans.find({}, {"code": 1, "name": 1}).sort("order", 1).to_list()
    return {**found, "plans": [{"code": p["code"], "name": p["name"]} for p in plans]}


@router.get("/customers/{customer_id}/usage")
async def customer_usage(
    customer_id: str, db: DB, principal: SuperAdmin,
    day: Day | None = Query(None, alias="date"),
):
    org = oid(customer_id, "Organization")
    if not await db.organizations.find_one({"_id": org}, {"_id": 1}):
        raise not_found("Organization")
    return await service.usage(db, org, day)


@router.patch("/customers/{customer_id}", status_code=204)
async def change_customer(
    customer_id: str, body: CustomerPatch, db: DB, principal: SuperAdmin
):
    org = oid(customer_id, "Organization")
    found = await db.organizations.find_one({"_id": org})
    if not found:
        raise not_found("Organization")
    change: dict = {}
    if body.planCode is not None:
        if not await db.subscription_plans.find_one({"code": body.planCode}):
            raise not_found("Plan")
        change["planCode"] = body.planCode
        await audit(db, principal, "admin.set_plan", f"{found['name']}: {body.planCode}", org)
    if body.endsAt is not None:
        change |= {"currentPeriodEnd": body.endsAt, "status": "active"}
        day = (body.endsAt.astimezone(now().tzinfo) + service.BANGKOK).date().isoformat()
        await audit(db, principal, "admin.set_end", f"{found['name']}: {day}", org)
    if body.suspended is not None:
        if body.suspended and await billing.has_admin(db, org):
            raise ApiError(422, "ADMIN_CUSTOMER", "The platform admin cannot be suspended")
        change["suspendedAt"] = now() if body.suspended else None
        await audit(db, principal, "admin.suspend" if body.suspended else "admin.reopen",
                    found["name"], org)
    if not change:
        return
    await db.subscriptions.update_one(
        {"organizationId": org},
        {"$set": {**change, "updatedAt": now()},
         "$setOnInsert": {"createdAt": now(),
                          **({} if "planCode" in change else {"planCode": billing.PLAN_CODE})}},
        upsert=True,
    )


@router.get("/payments")
async def payments(
    db: DB, principal: SuperAdmin,
    status: Literal["", "pending", "approved", "rejected"] = "pending",
    customer: str = "", number: int = Number, pageSize: int = Query(20, ge=1, le=100),
):
    query: dict = {"status": status} if status else {}
    if customer:
        query["organizationId"] = oid(customer, "Organization")
    # The one that has waited longest comes first; history starts with the newest.
    order = 1 if status == "pending" else -1
    rows = await db.payments.find(query).sort("createdAt", order).skip(
        (number - 1) * pageSize).limit(pageSize).to_list()
    names = await service.names(db, [r["organizationId"] for r in rows])
    items = [{**billing.view(r, with_slip=True),
              "organizationName": names.get(r["organizationId"], "")} for r in rows]
    return page(items, await db.payments.count_documents(query), number, pageSize)


async def _review(db: DB, principal: SuperAdmin, payment_id: str, approve: bool) -> None:
    payment = await billing.review(db, principal.user_id, oid(payment_id, "Payment"), approve)
    await notify(
        db, payment["organizationId"], {payment["submittedBy"]},
        "success" if approve else "failed", f"{payment['amountThb']} THB",
        "Payment approved" if approve else "Payment rejected. Check the slip and send it again",
        "/subscription",
    )
    names = await service.names(db, [payment["organizationId"]])
    await audit(db, principal, "billing.approve" if approve else "billing.reject",
                f"{names.get(payment['organizationId'], '')}: {payment['amountThb']} THB",
                payment["_id"])


@router.post("/payments/{payment_id}/approve", status_code=204)
async def approve(payment_id: str, db: DB, principal: SuperAdmin):
    await _review(db, principal, payment_id, True)


@router.post("/payments/{payment_id}/reject", status_code=204)
async def reject(payment_id: str, db: DB, principal: SuperAdmin):
    await _review(db, principal, payment_id, False)


@router.get("/pricing")
async def pricing(db: DB, principal: SuperAdmin):
    coupons = await db.coupons.find().sort("createdAt", -1).limit(200).to_list()
    used = {r["_id"]: r["n"] for r in await service.rows(db.payments, [
        {"$match": {"status": "approved", "coupon": {"$ne": None}}},
        {"$group": {"_id": "$coupon", "n": {"$sum": 1}}}])}
    sold = {r["_id"]: r["n"] for r in await service.rows(db.payments, [
        {"$match": {"status": "approved"}},
        {"$group": {"_id": "$months", "n": {"$sum": 1}}}])}
    return {"options": (await billing.plan(db))["options"],
            "sold": {str(months): n for months, n in sold.items()},
            "coupons": [{**serialize(c), "used": used.get(c["code"], 0)} for c in coupons],
            "paymentInfo": await billing.payment_info(db)}


@router.put("/pricing/options", status_code=204)
async def set_options(body: PackagesIn, db: DB, principal: SuperAdmin):
    options = [o.model_dump() for o in body.options]
    await db.subscription_plans.update_one(
        {"code": billing.PLAN_CODE}, {"$set": {"options": options, "updatedAt": now()}})
    await audit(db, principal, "admin.set_prices",
                ", ".join(f"{o['months']}: {o['priceThb']} THB" for o in options))


@router.post("/pricing/coupons", status_code=201)
async def add_coupon(body: CouponIn, db: DB, principal: SuperAdmin):
    code, stamp = body.code.upper(), now()
    if await db.coupons.find_one({"code": code}):
        raise ApiError(409, "DUPLICATE", "This coupon already exists")
    coupon = {"code": code, "monthlyPriceThb": body.monthlyPriceThb, "expiresAt": body.expiresAt,
              "active": True, "createdAt": stamp, "updatedAt": stamp}
    await db.coupons.insert_one(coupon)
    await audit(db, principal, "admin.coupon_add", code)
    return serialize(coupon)


@router.patch("/pricing/coupons/{coupon_id}", status_code=204)
async def switch_coupon(coupon_id: str, body: CouponPatch, db: DB, principal: SuperAdmin):
    found = await db.coupons.find_one_and_update(
        {"_id": oid(coupon_id, "Coupon")}, {"$set": {"active": body.active, "updatedAt": now()}})
    if not found:
        raise not_found("Coupon")
    await audit(db, principal, "admin.coupon_on" if body.active else "admin.coupon_off",
                found["code"])


@router.put("/payment-info", status_code=204)
async def set_payment_info(body: PaymentInfoIn, db: DB, principal: SuperAdmin):
    await db.system_settings.update_one(
        {"key": billing.PAYMENT_SETTING},
        {"$set": {"value": body.model_dump(), "updatedAt": now()},
         "$setOnInsert": {"createdAt": now()}},
        upsert=True,
    )
    await audit(db, principal, "billing.payment_info", body.accountName)


@router.get("/websites")
async def websites(db: DB, principal: SuperAdmin, days: int = Query(30, ge=1, le=365)):
    return {"items": await service.websites(db, days)}


@router.get("/jobs")
async def jobs(
    db: DB, principal: SuperAdmin, website: str = Query("", max_length=100), customer: str = "",
    group: Literal["", "active", "attention", "failed", "success"] = "",
    q: str = Query("", max_length=100), number: int = Number,
    pageSize: int = Query(20, ge=1, le=100),
):
    return await service.jobs(db, group, website, customer, q.strip(), number, pageSize)


@router.get("/jobs/{job_id}/logs")
async def logs(job_id: str, db: DB, principal: SuperAdmin):
    found = await db.automation_logs.find({"jobId": oid(job_id, "Job")}).sort(
        [("createdAt", 1), ("_id", 1)]).limit(500).to_list()
    return {"items": serialize(found)}


@router.get("/activity")
async def activity(
    db: DB, principal: SuperAdmin, number: int = Number, pageSize: int = Query(30, ge=1, le=100),
):
    docs = await db.audit_logs.find().sort("createdAt", -1).skip(
        (number - 1) * pageSize).limit(pageSize).to_list()
    org = await service.names(db, [d["organizationId"] for d in docs])
    return page([{**serialize(d), "organizationName": org.get(d["organizationId"], "")}
                 for d in docs], await db.audit_logs.count_documents({}), number, pageSize)
