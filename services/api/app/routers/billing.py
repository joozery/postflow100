from fastapi import APIRouter, Form, Query, UploadFile

from app.database.mongo import serialize
from app.security.auth import DB, Auth, Owner, repo
from app.services import billing as service
from app.services.activity import audit

router = APIRouter(tags=["billing"])


@router.get("/billing/packages")
async def packages(db: DB):
    """What the home page shows to visitors: packages and limits, nothing about any customer."""
    plan = await service.plan(db)
    return {"options": plan["options"], "limits": plan["limits"]}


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
        "suspended": bool((sub or {}).get("suspendedAt")),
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
