from datetime import UTC, datetime, timedelta

import pytest
from bson import ObjectId
from conftest import make_account, make_property

from app.database.mongo import now
from app.services import billing


@pytest.fixture
async def admin(make_owner, db):
    user = await make_owner()
    await db.users.update_one({"email": user.email}, {"$set": {"isSuperAdmin": True}})
    return user


async def customer_of(admin, user) -> dict:
    found = await admin.call("GET", f"/admin/customers?q={user.email}")
    assert found["total"] == 1
    return found["items"][0]


async def test_only_the_platform_admin_gets_in(owner, http):
    from app.main import app

    routes = [(method.upper(), path) for path, item in app.openapi()["paths"].items()
              if path.startswith("/api/v1/admin/") for method in item]
    assert len(routes) >= 17
    for method, path in routes:
        path = path.removeprefix("/api/v1").replace("{", "").replace("}", "")
        await owner.call(method, path, expect=403, **({} if method == "GET" else {"json": {}}))
        assert (await http.request(method, f"/api/v1{path}")).status_code == 401


async def test_customers_by_urgency(admin, make_owner):
    await make_owner(paid=False)
    rank = ["expiring", "expired", "unpaid", "active", "suspended"]
    items = (await admin.call("GET", "/admin/customers?sort=urgent&pageSize=100"))["items"]
    order = [rank.index(c["state"]) for c in items]
    assert len(items) >= 2 and order == sorted(order)
    assert "rank" not in items[0] and "gap" not in items[0]


async def test_customers_membership_and_suspension(admin, make_owner, db):
    user = await make_owner(paid=False)
    row = await customer_of(admin, user)
    assert (row["state"], row["ownerEmail"]) == ("unpaid", user.email)
    path = f"/admin/customers/{row['id']}"

    async def change(**body):
        await admin.call("PATCH", path, json=body)
        return (await customer_of(admin, user))["state"]

    assert await change(endsAt=(now() + timedelta(days=30)).isoformat()) == "active"
    await user.call("GET", "/properties")
    assert await change(endsAt=(now() + timedelta(days=3)).isoformat()) == "expiring"

    assert await change(suspended=True) == "suspended"
    await user.call("GET", "/properties", expect=402)
    assert (await user.call("GET", "/billing"))["suspended"] is True
    assert not await billing.may_run(db, ObjectId(row["id"]))  # scheduled jobs stop as well
    assert await change(suspended=False) == "expiring"
    await user.call("GET", "/properties")

    assert await change(endsAt=(now() - timedelta(days=1)).isoformat()) == "expired"
    await admin.call("PATCH", path, json={"planCode": "nope"}, expect=404)
    own = await customer_of(admin, admin)
    await admin.call("PATCH", f"/admin/customers/{own['id']}", json={"suspended": True}, expect=422)
    log = (await admin.call("GET", "/admin/activity"))["items"]
    assert log[0]["action"] == "admin.set_end" and log[0]["organizationName"]


async def test_customer_page_never_shows_website_passwords(admin, owner):
    await make_property(owner)
    await make_account(owner, label="main")
    row = await customer_of(admin, owner)
    assert row["properties"] == 1
    data = await admin.call("GET", f"/admin/customers/{row['id']}")
    assert set(data["accounts"][0]) <= {
        "id", "websiteKey", "label", "status", "lastError", "lastCheckedAt"}
    assert "s3cret-value" not in str(data) and "passwordHash" not in str(data)
    await admin.call("GET", f"/admin/customers/{ObjectId()}", expect=404)


async def test_prices_and_coupons(admin, make_owner, db):
    user = await make_owner(paid=False)
    pricing = await admin.call("GET", "/admin/pricing")
    before = pricing["options"]
    approved = await db.payments.count_documents({"status": "approved"})
    assert sum(pricing["sold"].values()) == approved
    try:
        await admin.call("PUT", "/admin/pricing/options", json={"options": [
            {"months": 3, "days": 90, "priceThb": 3000},
            {"months": 1, "days": 30, "priceThb": 900}]})
        options = (await user.call("GET", "/billing"))["options"]
        assert [(o["months"], o["priceThb"]) for o in options] == [(1, 900), (3, 3000)]
        twice = [{"months": 1, "days": 30, "priceThb": 1}] * 2
        await admin.call("PUT", "/admin/pricing/options", json={"options": twice}, expect=422)

        coupon = {"code": f"t{ObjectId()}", "monthlyPriceThb": 500}
        await admin.call("POST", "/admin/pricing/coupons", json=coupon)
        await admin.call("POST", "/admin/pricing/coupons", json=coupon, expect=409)
        quote = await user.call("GET", f"/billing?coupon={coupon['code']}")
        assert quote["options"][0]["priceThb"] == 500
        listed = (await admin.call("GET", "/admin/pricing"))["coupons"][0]
        assert listed["code"] == coupon["code"].upper()
        await admin.call("PATCH", f"/admin/pricing/coupons/{listed['id']}", json={"active": False})
        assert (await user.call("GET", f"/billing?coupon={coupon['code']}"))["coupon"] is None
    finally:
        await admin.call("PUT", "/admin/pricing/options", json={"options": before})


async def test_overview_jobs_and_websites(admin, owner):
    prop, account = await make_property(owner), await make_account(owner)
    await owner.call("POST", "/campaigns", json={
        "name": "c", "propertyIds": [prop["id"]], "accountIds": [account["id"]]})
    org = (await customer_of(admin, owner))["id"]
    found = await admin.call("GET", f"/admin/jobs?group=active&customer={org}")
    assert found["total"] == 1 and found["items"][0]["organizationName"] == "Org"
    assert "idempotencyKey" not in found["items"][0]
    assert (await admin.call("GET", f"/admin/jobs?group=failed&customer={org}"))["total"] == 0
    await admin.call("GET", f"/admin/jobs/{found['items'][0]['id']}/logs")
    data = await admin.call("GET", "/admin/overview")
    assert len(data["revenue"]) == 12 and len(data["daily"]) == 14
    assert data["kpis"]["customers"] >= 2 and data["kpis"]["activeJobs"] >= 1
    assert (await admin.call("GET", "/admin/health"))["mongodb"] is True
    assert isinstance((await admin.call("GET", "/admin/websites"))["items"], list)


async def test_usage_of_one_day(admin, owner, db):
    prop = await make_property(owner)
    accounts = [await make_account(owner, label=f"a{i}") for i in range(5)]
    await owner.call("POST", "/campaigns", json={
        "name": "c", "propertyIds": [prop["id"]], "accountIds": [a["id"] for a in accounts]})
    org = (await customer_of(admin, owner))["id"]
    path = f"/admin/customers/{org}/usage"
    jobs = await db.publishing_jobs.find({"organizationId": ObjectId(org)}).sort("_id", 1).to_list()

    async def change(index: int, **fields):
        await db.publishing_jobs.update_one({"_id": jobs[index]["_id"]}, {"$set": fields})

    # 2026-03-10 in Thailand runs from 17:00 UTC on the 9th to 17:00 UTC on the 10th.
    first, last = datetime(2026, 3, 9, 17, tzinfo=UTC), datetime(2026, 3, 10, 16, 59, tzinfo=UTC)
    await change(0, status="success", finishedAt=first, websiteKey="other")
    await change(1, status="failed", finishedAt=last, message="Sign-in failed", errorCode="X")
    await change(2, status="failed", finishedAt=last, errorCode="SUBMISSION_UNCERTAIN")
    await change(3, status="success", finishedAt=last + timedelta(minutes=1))  # the next day

    data = await admin.call("GET", f"{path}?date=2026-03-10")
    assert (data["total"], data["websites"], data["properties"]) == (3, 2, 1)
    assert data["counts"] == {
        "success": 1, "failed": 1, "unsure": 1, "waiting": 0, "cancelled": 0}
    failed = next(i for i in data["items"] if i["outcome"] == "failed")
    assert failed["message"] == "Sign-in failed" and "idempotencyKey" not in failed
    assert (await admin.call("GET", f"{path}?date=2026-03-11"))["total"] == 1

    # Failed long ago and queued again just now: today's work, not that day's.
    await change(4, startedAt=first, finishedAt=None)
    today = await admin.call("GET", path)
    assert today["total"] == today["counts"]["waiting"] == 1
    # Bumping or deleting a listing is not a post.
    await change(4, action="renew")
    assert (await admin.call("GET", path))["total"] == 0

    await admin.call("GET", f"{path}?date=nope", expect=422)
    await admin.call("GET", f"{path}?date=0001-01-01", expect=422)
    await admin.call("GET", f"/admin/customers/{ObjectId()}/usage", expect=404)
