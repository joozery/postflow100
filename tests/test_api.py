import uuid

from conftest import INTERNAL, PROPERTY, jpeg, make_account, make_property, sign_in


async def test_requires_a_token_and_internal_secret(http):
    assert (await http.get("/api/v1/properties")).status_code == 401
    bad = await http.post("/api/v1/auth/login", json={"email": "a@b.co", "password": "x"})
    assert bad.status_code == 403


async def test_health(http):
    response = await http.get("/health/ready")
    assert response.json()["checks"] == {"mongodb": "ok", "redis": "ok"}


async def test_tenants_are_isolated(make_owner):
    a, b = await make_owner(), await make_owner()
    prop = await make_property(a)
    account = await make_account(a)
    await b.call("GET", f"/properties/{prop['id']}", expect=404)
    await b.call("PATCH", f"/properties/{prop['id']}", json={"title": "x"}, expect=404)
    await b.call("DELETE", f"/properties/{prop['id']}", expect=404)
    await b.call("DELETE", f"/accounts/{account['id']}", expect=404)
    await b.call("POST", "/campaigns", expect=404, json={
        "name": "steal", "propertyIds": [prop["id"]], "accountIds": [account["id"]],
    })
    assert (await b.call("GET", "/properties"))["total"] == 0
    assert (await b.call("GET", "/accounts"))["items"] == []


async def test_client_cannot_set_tenant_fields(owner):
    await owner.call("POST", "/properties", expect=422,
                     json={**PROPERTY, "organizationId": "0" * 24})


async def test_a_membership_is_for_one_person(owner):
    error = await owner.call("POST", "/team", expect=402, json={
        "name": "second", "email": f"second-{owner.email}", "password": "password-123",
        "role": "agent",
    })
    assert error["error"]["code"] == "PLAN_LIMIT"


async def test_roles(http, owner, team_plan):
    mine = await make_property(owner, code="ROLE-1")
    for role in ("agent", "viewer"):
        await owner.call("POST", "/team", json={
            "name": role, "email": f"{role}-{owner.email}", "password": "password-123",
            "role": role,
        })
    agent = await sign_in(http, f"agent-{owner.email}", "password-123")
    viewer = await sign_in(http, f"viewer-{owner.email}", "password-123")

    assert (await viewer.call("GET", "/properties"))["total"] == 1
    await viewer.call("POST", "/properties", json=PROPERTY, expect=403)
    await viewer.call("POST", "/team", json={}, expect=403)

    assert (await agent.call("GET", "/properties"))["total"] == 0
    await agent.call("GET", f"/properties/{mine['id']}", expect=404)
    own = await make_property(agent)
    assert (await agent.call("GET", "/properties"))["items"][0]["id"] == own["id"]
    await agent.call("POST", "/accounts", expect=403, json={
        "websiteKey": "demo", "label": "x", "credentials": {"username": "a", "password": "b"},
    })

    # Removing a member ends their sessions at once.
    members = (await owner.call("GET", "/team"))["items"]
    member = next(m for m in members if m["role"] == "agent")
    await owner.call("DELETE", f"/team/{member['id']}")
    await agent.call("GET", "/properties", expect=401)


async def test_drafts_and_completeness(owner):
    draft = await owner.call("POST", "/properties", json={"title": "half"})
    assert draft["status"] == "draft" and draft["code"]
    error = await owner.call("PATCH", f"/properties/{draft['id']}",
                             json={"status": "active"}, expect=422)
    assert error["error"]["code"] == "INCOMPLETE_PROPERTY"


async def test_search_duplicate_archive_delete(owner):
    prop = await make_property(owner, code="FIND-ME", title="Riverside (condo)")
    assert (await owner.call("GET", "/properties?q=(condo"))["total"] == 1
    copy = await owner.call("POST", f"/properties/{prop['id']}/duplicate")
    assert copy["status"] == "draft" and copy["code"] == "FIND-ME-2"
    result = await owner.call("POST", "/properties/bulk",
                              json={"ids": [copy["id"]], "action": "delete"})
    assert result["done"] == 1
    assert (await owner.call("GET", "/properties"))["total"] == 1


async def test_image_upload_validates_content(owner):
    prop = await make_property(owner)
    base = f"/properties/{prop['id']}/images"

    async def upload(data: bytes) -> str:
        target = await owner.call("POST", f"{base}/presign", json={
            "filename": "a.jpg", "contentType": "image/jpeg", "size": len(data),
        })
        url = target["url"].removeprefix("http://test")
        assert (await owner.http.put(url, content=data)).status_code == 200
        return target["imageId"]

    bad = await upload(b"<script>not an image</script>")
    await owner.call("POST", f"{base}/{bad}/complete", expect=422)
    first, second = await upload(jpeg()), await upload(jpeg())
    assert (await owner.call("POST", f"{base}/{first}/complete"))["isCover"]
    await owner.call("POST", f"{base}/{second}/complete")
    ordered = await owner.call("PUT", f"{base}/order",
                               json={"imageIds": [second, first], "coverId": second})
    assert [i["id"] for i in ordered] == [second, first] and ordered[0]["isCover"]
    listed = (await owner.call("GET", "/properties"))["items"][0]
    assert listed["coverUrl"]
    path = listed["coverUrl"].removeprefix("http://test")
    assert (await owner.http.get(path)).status_code == 200
    assert (await owner.http.get(path.replace("sig=", "sig=0"))).status_code == 403
    await owner.call("DELETE", f"{base}/{second}")
    assert (await owner.call("GET", f"/properties/{prop['id']}"))["images"][0]["isCover"]


async def test_excel_round_trip(owner):
    await make_property(owner, code="XL-1", title="=HYPERLINK(1)", facilities=["Pool", "Gym"])
    workbook = await owner.call("GET", "/properties/export")
    other_code = f"XL-{uuid.uuid4().hex[:6]}"
    import io

    from openpyxl import load_workbook

    book = load_workbook(io.BytesIO(workbook))
    sheet = book.active
    assert sheet["B2"].value == "'=HYPERLINK(1)" and sheet["B2"].data_type == "s"
    sheet["A2"] = other_code
    out = io.BytesIO()
    book.save(out)
    result = await owner.call("POST", "/properties/import",
                              files={"file": ("p.xlsx", out.getvalue())})
    assert result == {"created": 1, "renamed": [], "errors": []}
    again = await owner.call("POST", "/properties/import",
                             files={"file": ("p.xlsx", out.getvalue())})
    assert again == {"created": 1, "errors": [],
                     "renamed": [{"row": 2, "from": other_code, "to": f"{other_code}-2"}]}


async def test_a_code_in_use_gets_the_next_number(make_owner):
    owner, other = await make_owner(), await make_owner()
    codes = [(await owner.call("POST", "/properties", json={"code": "A1"}))["code"]
             for _ in range(3)]
    assert codes == ["A1", "A1-2", "A1-3"]
    assert (await other.call("POST", "/properties", json={"code": "A1"}))["code"] == "A1"
    items = {p["code"]: p["id"] for p in (await owner.call("GET", "/properties"))["items"]}
    copy = await owner.call("POST", f"/properties/{items['A1-2']}/duplicate")
    assert copy["code"] == "A1-4"  # not A1-2-2
    # Saving under its own code changes nothing; under a used one it is numbered, only once.
    path = f"/properties/{items['A1-3']}"
    assert (await owner.call("PATCH", path, json={"code": "A1-3"}))["code"] == "A1-3"
    for _ in range(2):
        assert (await owner.call("PATCH", path, json={"code": "A1"}))["code"] == "A1-3"
    long = "L" * 40
    await owner.call("POST", "/properties", json={"code": long})
    assert (await owner.call("POST", "/properties", json={"code": long}))["code"] == "L" * 35 + "-2"


async def test_credentials_are_encrypted_and_never_returned(owner, db):
    account = await make_account(owner, label="secure")
    assert account["status"] == "connected"
    assert "s3cret-value" not in str(await owner.call("GET", "/accounts"))
    stored = await db.website_accounts.find_one({"label": "secure"})
    assert b"s3cret-value" not in stored["credentials"]["data"]
    await owner.call("DELETE", f"/accounts/{account['id']}")
    gone = await db.website_accounts.find_one({"_id": stored["_id"]})
    assert "credentials" not in gone


async def test_plan_limits_come_from_database(owner, db):
    await db.subscription_plans.update_one({"code": "monthly"}, {"$set": {"limits.properties": 1}})
    try:
        await make_property(owner)
        error = await owner.call("POST", "/properties", json=PROPERTY, expect=402)
        assert error["error"]["code"] == "PLAN_LIMIT"
    finally:
        await db.subscription_plans.update_one(
            {"code": "monthly"}, {"$set": {"limits.properties": 2000}}
        )


async def test_logout_revokes_the_session(owner):
    await owner.call("POST", "/auth/logout")
    await owner.call("GET", "/auth/me", expect=401)


async def test_login_is_throttled(http):
    body = {"email": "nobody@test.example.com", "password": "wrong-password"}
    codes = [
        (await http.post("/api/v1/auth/login", json=body, headers=INTERNAL)).status_code
        for _ in range(11)
    ]
    assert codes[0] == 401 and codes[-1] == 429


async def test_dashboard_analytics_and_management(owner):
    await make_property(owner)
    assert (await owner.call("GET", "/dashboard"))["kpis"]["properties"] == 1
    assert len((await owner.call("GET", "/analytics?days=7"))["daily"]) == 7
    for path in ("/auth/me", "/subscription", "/activity", "/notifications", "/organization",
                 "/websites", "/categories", "/campaigns", "/jobs", "/listings", "/team"):
        await owner.call("GET", path)
    await owner.call("GET", "/admin/overview", expect=403)
    category = await owner.call("POST", "/categories", json={"name": "Premium"})
    await make_property(owner, categoryId=category["id"])
    await owner.call("DELETE", f"/categories/{category['id']}")


async def test_dashboard_shows_only_what_the_user_may_see(http, make_owner, db, redis, team_plan):
    a, b = await make_owner(), await make_owner()
    prop, account = await make_property(a), await make_account(a)
    await a.call("POST", "/campaigns", json={
        "name": "c", "propertyIds": [prop["id"]], "accountIds": [account["id"]],
    })
    for role in ("agent", "viewer"):
        await a.call("POST", "/team", json={
            "name": role, "email": f"{role}-{a.email}", "password": "password-123", "role": role,
        })
    agent = await sign_in(http, f"agent-{a.email}", "password-123")
    viewer = await sign_in(http, f"viewer-{a.email}", "password-123")

    async def seen(user):
        data = await user.call("GET", "/dashboard")
        return (data["kpis"]["properties"], len(data["recentProperties"]),
                len(data["activeJobs"]), len(data["accounts"]), len(data["activity"]) > 0)

    assert await seen(a) == (1, 1, 1, 1, True)
    assert await seen(viewer) == (1, 1, 1, 1, True)
    assert await seen(b) == (0, 0, 0, 0, False)
    # Nothing is assigned to the agent; connected accounts are shared by the organization.
    assert await seen(agent) == (0, 0, 0, 1, False)


async def test_saved_contact_belongs_to_one_person(make_owner, db):
    a, b = await make_owner(), await make_owner()
    assert await a.call("GET", "/contact") == {"contact": None, "nationalIdEnding": ""}
    contact = {"name": "Somchai", "phone": "0800000000", "email": "a@b.co", "lineId": "som"}
    saved = await a.call("PATCH", "/contact", json={
        "contact": contact, "nationalId": "1-2345-67890-12-1"})
    assert saved == {"contact": contact, "nationalIdEnding": "0121"}
    member = await db.memberships.find_one({"contact.name": "Somchai"})
    assert b"1234567890121" not in bytes(member["nationalId"]["data"])
    # Saving one part keeps the other.
    await a.call("PATCH", "/contact", json={"contact": {**contact, "phone": "0811111111"}})
    saved = await a.call("GET", "/contact")
    assert (saved["contact"]["phone"], saved["nationalIdEnding"]) == ("0811111111", "0121")
    for wrong in ("1234567890122", "123", "abcdefghijklm"):
        await a.call("PATCH", "/contact", json={"nationalId": wrong}, expect=422)
    assert (await a.call("PATCH", "/contact", json={"nationalId": ""}))["nationalIdEnding"] == ""
    assert (await b.call("GET", "/contact"))["contact"] is None
