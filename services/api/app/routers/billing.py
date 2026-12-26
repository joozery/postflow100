from fastapi import APIRouter, Form, Query, UploadFile
from pydantic import Field

from app.database.mongo import now, serialize
from app.repositories.tenant import oid
from app.schemas.common import Schema
from app.security.auth import DB, Auth, Owner, SuperAdmin, repo
from app.services import billing as service
from app.services.activity import audit, notify

router = APIRouter(tags=["billing"])


class PaymentInfoIn(Schema):
    accountName: str = Field(min_length=1, max_length=120)
    promptpayId: str = Field("", max_length=20)
    bankCode: str = Field("", pattern="^[a-z]{0,10}$")
    accountNumber: str = Field("", max_length=30)


@router.get("/billing")
async def overview(db: DB, principal: Auth, coupon: str = Query("", max_length=40)):
    found = await service.coupon(db, coupon)
    plan = await service.plan(db)
    sub = await db.subscriptions.find_one({"organizationId": principal.organization_id})
    history = await repo(db, principal, "payments").collection.find(
        {"organizationId": principal.organization_id}
    ).sort("createdAt", -1).limit(12).to_list()
    return {
        "active": await service.is_active(db, principal.organization_id),
        "expiresAt": serialize((sub or {}).get("currentPeriodEnd")),
        "options": service.priced(plan["options"], found),
        "coupon": found["code"] if found else None,
        "paymentInfo": await service.payment_info(db),
        "payments": [service.view(p) for p in history],
    }


@router.post("/billing/payments", status_code=201)
async def submit(file: UploadFile, db: DB, principal: Owner, months: int = Form(1),
                 coupon: str = Form("", max_length=40)):
    data = await file.read(service.MAX_SLIP_BYTES + 1)
    payment = await service.submit(db, principal, data, file.content_type or "", months, coupon)
    await audit(db, principal, "billing.slip_submitted", f"{payment['amountThb']} THB")
    return payment


@router.get("/admin/payments")
async def pending(db: DB, principal: SuperAdmin):
    rows = await db.payments.find({"status": "pending"}).sort("createdAt", 1).limit(100).to_list()
    names = {o["_id"]: o["name"] async for o in db.organizations.find(
        {"_id": {"$in": [r["organizationId"] for r in rows]}}
    )}
    return {"items": [
        {**service.view(r, with_slip=True), "organizationName": names.get(r["organizationId"], "")}
        for r in rows
    ], "paymentInfo": await service.payment_info(db)}


async def _review(db: DB, principal: SuperAdmin, payment_id: str, approve: bool) -> None:
    payment = await service.review(db, principal.user_id, oid(payment_id, "Payment"), approve)
    await notify(
        db, payment["organizationId"], {payment["submittedBy"]},
        "success" if approve else "failed", f"{payment['amountThb']} THB",
        "Payment approved" if approve else "Payment rejected. Check the slip and send it again",
        "/subscription",
    )
    await audit(db, principal, "billing.approve" if approve else "billing.reject", payment_id)


@router.post("/admin/payments/{payment_id}/approve", status_code=204)
async def approve(payment_id: str, db: DB, principal: SuperAdmin):
    await _review(db, principal, payment_id, True)


@router.post("/admin/payments/{payment_id}/reject", status_code=204)
async def reject(payment_id: str, db: DB, principal: SuperAdmin):
    await _review(db, principal, payment_id, False)


@router.put("/admin/payment-info", status_code=204)
async def set_payment_info(body: PaymentInfoIn, db: DB, principal: SuperAdmin):
    await db.system_settings.update_one(
        {"key": service.PAYMENT_SETTING},
        {"$set": {"value": body.model_dump(), "updatedAt": now()},
         "$setOnInsert": {"createdAt": now()}},
        upsert=True,
    )
    await audit(db, principal, "billing.payment_info", body.accountName)
