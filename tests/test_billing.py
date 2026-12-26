import uuid
from datetime import datetime, timedelta

from bson import ObjectId
from conftest import jpeg, make_account, make_property

from app.database.mongo import now
from automation.tasks.publish import run_job


def unique_jpeg() -> bytes:
    # Bytes after the end-of-image marker keep it a valid JPEG with a new hash.
    return jpeg() + uuid.uuid4().bytes


async def slip(user, data=None, expect=201, months=1):
    return await user.call("POST", "/billing/payments", expect=expect, data={"months": str(months)},
                           files={"file": ("s.jpg", data or unique_jpeg(), "image/jpeg")})


async def test_must_pay_before_using(make_owner, db):
    user, admin = await make_owner(paid=False), await make_owner(paid=False)
    await db.users.update_one({"email": admin.email}, {"$set": {"isSuperAdmin": True}})
    error = await user.call("GET", "/properties", expect=402)
    assert error["error"]["code"] == "SUBSCRIPTION_REQUIRED"
    await user.call("GET", "/dashboard", expect=402)
    assert (await user.call("GET", "/auth/me"))["subscriptionActive"] is False
    options = (await user.call("GET", "/billing"))["options"]
    assert [(o["months"], o["priceThb"], o["days"]) for o in options] == [
        (1, 1200, 30), (6, 7200, 180), (12, 10000, 365)]
    await slip(user, expect=422, months=3)

    await slip(user, b"not an image", expect=422)
    payment = await slip(user)
    assert payment["amountThb"] == 1200 and "slipKey" not in payment
    await slip(user, expect=409)
    await user.call("GET", "/properties", expect=402)  # waiting for review
    await user.call("POST", f"/admin/payments/{payment['id']}/approve", expect=403)

    listed = (await admin.call("GET", "/admin/payments"))["items"]
    assert any(p["id"] == payment["id"] and p["slipUrl"] for p in listed)
    await admin.call("POST", f"/admin/payments/{payment['id']}/approve")
    await admin.call("POST", f"/admin/payments/{payment['id']}/approve", expect=404)
    await user.call("GET", "/properties")

    # A renewal adds to the time that is left.
    first = (await user.call("GET", "/billing"))["expiresAt"]
    again = await slip(user)
    await admin.call("POST", f"/admin/payments/{again['id']}/approve")
    second = (await user.call("GET", "/billing"))["expiresAt"]
    assert second > first


async def test_scheduled_job_stops_when_membership_ends(owner, db, redis):
    prop, account = await make_property(owner), await make_account(owner)
    created = await owner.call("POST", "/campaigns", json={
        "name": "c", "propertyIds": [prop["id"]], "accountIds": [account["id"]]})
    job = (await owner.call("GET", f"/campaigns/{created['id']}"))["jobs"][0]
    stored = await db.publishing_jobs.find_one({"_id": ObjectId(job["id"])})
    await db.subscriptions.update_one(
        {"organizationId": stored["organizationId"]},
        {"$set": {"currentPeriodEnd": now() - timedelta(seconds=1)}})
    result = await run_job(db, redis, stored["_id"])
    assert result and result.status == "failed"
    await owner.call("GET", "/properties", expect=402)


async def test_six_month_package(make_owner, db):
    user, admin = await make_owner(paid=False), await make_owner(paid=False)
    await db.users.update_one({"email": admin.email}, {"$set": {"isSuperAdmin": True}})
    payment = await slip(user, months=6)
    assert (payment["amountThb"], payment["days"]) == (7200, 180)
    await admin.call("POST", f"/admin/payments/{payment['id']}/approve")
    expires = datetime.fromisoformat((await user.call("GET", "/billing"))["expiresAt"])
    assert timedelta(days=179) < expires - now() <= timedelta(days=180)


async def test_slip_verification(make_owner, db, monkeypatch):
    from app.services import slipcheck

    admin = await make_owner(paid=False)
    await db.users.update_one({"email": admin.email}, {"$set": {"isSuperAdmin": True}})
    await admin.call("PUT", "/admin/payment-info",
                     json={"accountName": "Co", "accountNumber": "123-456"})
    reply: dict = {}
    sent: list = []

    async def fake(payload):
        sent.append(payload)
        return reply

    monkeypatch.setattr(slipcheck, "enabled", lambda: True)
    monkeypatch.setattr(slipcheck, "_request", fake)

    def good(ref, amount=1200, age=timedelta(minutes=5), code="200200"):
        return {"code": code, "data": {
            "transRef": ref, "amount": amount, "dateTime": (now() - age).isoformat()}}

    user = await make_owner(paid=False)
    ref = f"T{user.email}"
    reply.update(good(ref))
    assert (await slip(user))["status"] == "approved"
    await user.call("GET", "/properties")
    assert sent[0]["imageBase64"].startswith("data:image/jpeg;base64,")
    conditions = sent[0]["checkCondition"]
    assert conditions["checkDuplicate"] and conditions["checkAmount"]["amount"] == "1200"
    assert conditions["checkReceiver"] == [{"accountNumber": "123456"}]

    # The same transfer cannot pay for another organization.
    other = await make_owner(paid=False)
    error = await slip(other, expect=409)
    assert error["error"]["code"] == "SLIP_DUPLICATE"
    await other.call("GET", "/properties", expect=402)

    reply.clear()
    reply.update(code="200500")
    assert (await slip(other, expect=422))["error"]["code"] == "SLIP_FRAUD"

    # Anything doubtful waits for a person instead of being approved.
    for doubtful in (good("old-" + ref, age=timedelta(days=30)), good("amt-" + ref, amount=1),
                     {"code": "200401"}):
        person = await make_owner(paid=False)
        reply.clear()
        reply.update(doubtful)
        assert (await slip(person))["status"] == "pending"
        await person.call("GET", "/properties", expect=402)
    await db.system_settings.delete_many({"key": "payment"})


async def test_same_slip_cannot_be_sent_again(make_owner, db, monkeypatch):
    from app.services import slipcheck

    admin, user, other = [await make_owner(paid=False) for _ in range(3)]
    await db.users.update_one({"email": admin.email}, {"$set": {"isSuperAdmin": True}})
    image = unique_jpeg()
    payment = await slip(user, image)
    await admin.call("POST", f"/admin/payments/{payment['id']}/approve")
    for sender in (user, other):
        error = await slip(sender, image, expect=409)
        assert error["error"]["code"] == "SLIP_DUPLICATE"

    async def conflicted(*args):
        return slipcheck.SlipResult("refused", "400409")

    monkeypatch.setattr(slipcheck, "check", conflicted)
    assert (await slip(other, expect=422))["error"]["code"] == "SLIP_BUSY"
    assert not (await other.call("GET", "/billing"))["payments"]


async def test_coupon_sets_the_monthly_price(make_owner, db):
    await db.coupons.delete_many({})
    await db.coupons.insert_many([
        {"code": "NINE", "monthlyPriceThb": 900, "active": True, "expiresAt": None},
        {"code": "OFF", "monthlyPriceThb": 1, "active": False, "expiresAt": None},
    ])
    user = await make_owner(paid=False)
    quoted = await user.call("GET", "/billing?coupon=nine")
    assert quoted["coupon"] == "NINE"
    # 12 months already costs less than 12 x 900, so it is left alone.
    assert [o["priceThb"] for o in quoted["options"]] == [900, 5400, 10_000]
    assert (await user.call("GET", "/billing?coupon=OFF"))["coupon"] is None

    slip = {"file": ("s.jpg", unique_jpeg(), "image/jpeg")}
    await user.call("POST", "/billing/payments", expect=422,
                    data={"months": "1", "coupon": "OFF"}, files=slip)
    paid = await user.call("POST", "/billing/payments",
                           data={"months": "1", "coupon": "NINE"}, files=slip)
    assert (paid["amountThb"], paid["coupon"], paid["days"]) == (900, "NINE", 30)
