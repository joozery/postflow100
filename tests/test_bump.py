from datetime import timedelta

from bson import ObjectId
from conftest import make_account, make_property
from test_engine import campaign, work

from app.database.mongo import now
from automation.scheduler.bump import bump_due
from automation.tasks.publish import run_job


async def test_daily_bump(owner, make_owner, db, redis):
    prop, account = await make_property(owner), await make_account(owner)
    await work(db, redis, owner, await campaign(owner, prop, account))
    listing = (await owner.call("GET", "/listings"))["items"][0]
    listing_id = ObjectId(listing["id"])
    stranger = await make_owner()
    await stranger.call("PUT", f"/listings/{listing['id']}/auto-renew", expect=404,
                        json={"enabled": True})

    await owner.call("PUT", "/listings/auto-renew", json={"enabled": True})
    renewals = {"organizationId": (await db.published_listings.find_one(
        {"_id": listing_id}))["organizationId"], "action": "renew"}
    await bump_due(db, redis)
    await bump_due(db, redis)  # not due again for a day
    jobs = await db.publishing_jobs.find(renewals).to_list()
    assert len(jobs) == 1 and jobs[0]["automatic"]
    before = await db.notifications.count_documents({})
    result = await run_job(db, redis, jobs[0]["_id"])
    assert result and result.status == "success"
    assert await db.notifications.count_documents({}) == before
    assert (await owner.call("GET", "/listings"))["items"][0]["renewedAt"]

    async def make_due():
        await db.published_listings.update_one(
            {"_id": listing_id}, {"$set": {"autoRenewAt": now() - timedelta(seconds=1)}})

    await make_due()
    await bump_due(db, redis)
    assert await db.publishing_jobs.count_documents(renewals) == 2

    await owner.call("PUT", f"/listings/{listing['id']}/auto-renew", json={"enabled": False})
    await make_due()
    await bump_due(db, redis)
    assert await db.publishing_jobs.count_documents(renewals) == 2
