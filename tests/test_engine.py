from datetime import timedelta

from bson import ObjectId
from conftest import jpeg, make_account, make_property

from app.database.mongo import now
from automation.scheduler.beat import tick
from automation.tasks.publish import run_job


async def campaign(user, prop, account, **extra):
    created = await user.call("POST", "/campaigns", json={
        "name": "c", "propertyIds": [prop["id"]], "accountIds": [account["id"]], **extra,
    })
    return (await user.call("GET", f"/campaigns/{created['id']}"))["jobs"][0]


async def work(db, redis, user, job, times: int = 1) -> dict:
    for _ in range(times):
        await run_job(db, redis, ObjectId(job["id"]))
    return await user.call("GET", f"/jobs/{job['id']}")


async def setup(user, simulation="success"):
    return await make_property(user), await make_account(user, simulation)


async def remote_count(db, account) -> int:
    return await db.demo_remote_listings.count_documents({"accountId": ObjectId(account["id"])})


async def test_publish_update_renew_delete(owner, db, redis):
    prop, account = await setup(owner)
    base = f"/properties/{prop['id']}/images"
    data = jpeg()
    target = await owner.call("POST", f"{base}/presign", json={
        "filename": "a.jpg", "contentType": "image/jpeg", "size": len(data)})
    await owner.http.put(target["url"].removeprefix("http://test"), content=data)
    await owner.call("POST", f"{base}/{target['imageId']}/complete")

    job = await work(db, redis, owner, await campaign(owner, prop, account))
    assert (job["status"], job["progress"]) == ("success", 100)
    assert "/demo-site/listings/DEMO-" in job["publishedUrl"]
    logs = (await owner.call("GET", f"/jobs/{job['id']}/logs"))["items"]
    assert [row["status"] for row in logs][-1] == "success"
    assert "s3cret-value" not in str(logs)
    assert (await owner.call("GET", "/notifications"))["unread"] == 1

    for action in ("update", "renew", "delete"):
        listing = (await owner.call("GET", "/listings"))["items"][0]
        created = await owner.call("POST", f"/listings/{listing['id']}/actions",
                                   json={"action": action})
        step = (await owner.call("GET", f"/campaigns/{created['id']}"))["jobs"][0]
        assert (await work(db, redis, owner, step))["status"] == "success"
    assert (await owner.call("GET", "/listings"))["total"] == 0
    assert await remote_count(db, account) == 0


async def test_a_photo_can_be_left_out_on_one_website(owner, db, redis):
    prop, account = await setup(owner)
    base, data, ids = f"/properties/{prop['id']}/images", jpeg(), []
    for name in ("cover.jpg", "b.jpg", "c.jpg"):
        target = await owner.call("POST", f"{base}/presign", json={
            "filename": name, "contentType": "image/jpeg", "size": len(data)})
        await owner.http.put(target["url"].removeprefix("http://test"), content=data)
        ids.append((await owner.call("POST", f"{base}/{target['imageId']}/complete"))["id"])
    await owner.call("PUT", f"{base}/{ids[0]}/skip", json={"websiteKeys": ["nope"]}, expect=422)
    skipped = await owner.call("PUT", f"{base}/{ids[0]}/skip", json={"websiteKeys": ["demo"]})
    assert skipped["skipWebsites"] == ["demo"]
    await owner.call("PUT", f"{base}/{ids[1]}/skip", json={"websiteKeys": ["hyresidence.com"]})
    job = await work(db, redis, owner, await campaign(owner, prop, account))
    assert job["status"] == "success"
    remote = await db.demo_remote_listings.find_one({"accountId": ObjectId(account["id"])})
    assert remote["images"] == 2
    listed = (await owner.call("GET", f"/properties/{prop['id']}"))["images"]
    assert [i["skipWebsites"] for i in listed] == [["demo"], ["hyresidence.com"], []]


async def test_no_duplicate_publication(owner, db, redis):
    prop, account = await setup(owner)
    job = await campaign(owner, prop, account)
    body = {"name": "again", "propertyIds": [prop["id"]], "accountIds": [account["id"]]}
    error = await owner.call("POST", "/campaigns", json=body, expect=422)
    assert error["error"]["details"][0]["message"] == "IN_PROGRESS"
    await work(db, redis, owner, job, times=2)  # a duplicate queue message is harmless
    await owner.call("POST", "/campaigns", json=body, expect=422)
    assert await remote_count(db, account) == 1


async def test_transient_error_is_retried(owner, db, redis):
    prop, account = await setup(owner, "transient_error")
    job = await campaign(owner, prop, account)
    first = await work(db, redis, owner, job)
    assert first["status"] == "queued" and first["submissionAttempted"] is False
    assert (await work(db, redis, owner, job))["status"] == "success"


async def test_rejection_fails_without_retry_and_can_be_retried(owner, db, redis):
    prop, account = await setup(owner, "rejected")
    job = await work(db, redis, owner, await campaign(owner, prop, account))
    assert (job["status"], job["errorCode"], job["attempts"]) == ("failed", "REJECTED", 1)
    assert (await owner.call("POST", f"/jobs/{job['id']}/retry"))["status"] == "queued"


async def test_uncertain_submission_is_verified_not_resubmitted(owner, db, redis):
    prop, account = await setup(owner, "uncertain_submission")
    job = await campaign(owner, prop, account)
    first = await work(db, redis, owner, job)
    assert first["status"] == "queued" and first["submissionAttempted"] is True
    assert (await work(db, redis, owner, job))["status"] == "success"
    assert await remote_count(db, account) == 1


async def test_verification_pauses_until_user_confirms(owner, db, redis):
    prop, account = await setup(owner, "verification_required")
    # The account check itself passes; OTP is demanded when publishing.
    job = await work(db, redis, owner, await campaign(owner, prop, account))
    assert job["status"] == "verification_required"
    await work(db, redis, owner, job)  # workers do not pick it up by themselves
    assert await remote_count(db, account) == 0
    await owner.call("POST", f"/jobs/{job['id']}/verify-complete")
    assert (await work(db, redis, owner, job))["status"] == "success"


async def test_cancel_and_schedule(owner, db, redis, no_broker):
    prop, account = await setup(owner)
    later = (now() + timedelta(hours=1)).isoformat()
    job = await campaign(owner, prop, account, scheduledAt=later)
    assert job["status"] == "scheduled"
    await tick(db, redis)
    assert (await work(db, redis, owner, job))["status"] == "scheduled"
    await db.publishing_jobs.update_one(
        {"_id": ObjectId(job["id"])}, {"$set": {"scheduledAt": now() - timedelta(seconds=1)}})
    await tick(db, redis)
    assert ObjectId(job["id"]) in no_broker
    cancelled = await owner.call("POST", f"/jobs/{job['id']}/cancel")
    assert cancelled["status"] == "cancelled"
    assert (await work(db, redis, owner, job))["status"] == "cancelled"
    await campaign(owner, prop, account)  # the duplicate guard was released


async def test_dead_worker_is_recovered_without_duplicate(owner, db, redis):
    prop, account = await setup(owner, "uncertain_submission")
    job = await campaign(owner, prop, account)
    await work(db, redis, owner, job)
    await db.publishing_jobs.update_one({"_id": ObjectId(job["id"])}, {"$set": {
        "status": "publishing", "heartbeatAt": now() - timedelta(hours=1)}})
    await tick(db, redis)
    assert (await work(db, redis, owner, job))["status"] == "success"
    assert await remote_count(db, account) == 1


async def test_busy_account_waits(owner, db, redis):
    prop, account = await setup(owner)
    await redis.set(f"lock:account:{account['id']}", "someone", ex=60)
    job = await work(db, redis, owner, await campaign(owner, prop, account))
    assert job["status"] == "queued" and job["attempts"] == 0
    await redis.delete(f"lock:account:{account['id']}")
