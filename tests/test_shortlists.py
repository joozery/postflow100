import uuid

from conftest import jpeg, make_property, sign_in

CONTACT = {"name": "Agent", "phone": "0812345678", "lineId": "@agent"}
SECRET = {
    "address": "99/1 Secret Road", "latitude": 13.7, "longitude": 100.5,
    "contact": {"name": "Landlord", "phone": "0999999999", "email": "", "lineId": ""},
}


async def make(user, *ids, **changes) -> dict:
    return await user.call("POST", "/shortlists", json={
        "title": "Picked", "propertyIds": list(ids), "contact": CONTACT, **changes})


async def public(http, path, expect=200):
    response = await http.get(f"/api/v1/public/shortlists/{path}")
    assert response.status_code == expect, response.text
    return response.json()


async def see(http, token, visitor, **body):
    response = await http.post(f"/api/v1/public/shortlists/{token}/views",
                               json={"visitorId": visitor, **body})
    assert response.status_code == 204, response.text


async def test_customer_sees_the_picked_properties_in_order(http, owner):
    a, b, c = [await make_property(owner, title=t, **SECRET) for t in "ABC"]
    link = await make(owner, c["id"], a["id"])
    page = await public(http, link["token"])
    assert [p["title"] for p in page["properties"]] == ["C", "A"]
    assert page["contact"] == CONTACT

    detail = await public(http, f"{link['token']}/properties/{c['id']}")
    assert detail["property"]["title"] == "C" and detail["nextId"] == a["id"]
    assert (detail["position"], detail["total"], detail["previousId"]) == (1, 2, None)
    # A property that was not picked cannot be reached through the link.
    await public(http, f"{link['token']}/properties/{b['id']}", 404)
    await public(http, f"{link['token']}/properties/nonsense", 404)
    await public(http, "wrong-token", 404)


async def test_the_owner_and_exact_place_stay_private(http, owner):
    prop = await make_property(owner, **SECRET)
    link = await make(owner, prop["id"])
    for path in (link["token"], f"{link['token']}/properties/{prop['id']}"):
        text = str(await public(http, path))
        for secret in ("Secret Road", "Landlord", "0999999999", "latitude", "organizationId"):
            assert secret not in text
    body = {"title": "x", "propertyIds": [prop["id"]], "contact": CONTACT,
            "showLocation": True}
    await owner.call("PUT", f"/shortlists/{link['id']}", json=body)
    detail = await public(http, f"{link['token']}/properties/{prop['id']}")
    assert detail["property"]["address"] == "99/1 Secret Road"
    assert "Landlord" not in str(detail)


async def test_photos_come_with_the_cover_first(http, owner):
    prop = await make_property(owner)
    base = f"/properties/{prop['id']}/images"
    ids = []
    for _ in range(2):
        target = await owner.call("POST", f"{base}/presign", json={
            "filename": "a.jpg", "contentType": "image/jpeg", "size": len(jpeg())})
        await http.put(target["url"].removeprefix("http://test"), content=jpeg())
        await owner.call("POST", f"{base}/{target['imageId']}/complete")
        ids.append(target["imageId"])
    await owner.call("PUT", f"{base}/order", json={"imageIds": ids, "coverId": ids[1]})
    link = await make(owner, prop["id"])
    assert len(link["covers"]) == 1
    cover = (await public(http, link["token"]))["properties"][0]["coverUrl"]
    images = (await public(http, f"{link['token']}/properties/{prop['id']}"))["property"]["images"]
    assert len(images) == 2 and images[0] == cover
    assert (await http.get(cover.removeprefix("http://test"))).status_code == 200


async def test_archived_deleted_and_closed(http, owner, db):
    a, b = await make_property(owner), await make_property(owner)
    link = await make(owner, a["id"], b["id"])
    await owner.call("POST", "/properties/bulk", json={"ids": [a["id"]], "action": "archive"})
    assert len((await public(http, link["token"]))["properties"]) == 1
    await public(http, f"{link['token']}/properties/{a['id']}", 404)
    await owner.call("DELETE", f"/properties/{b['id']}")
    assert (await public(http, link["token"]))["properties"] == []

    body = {"title": "x", "propertyIds": [a["id"]], "contact": CONTACT, "active": False}
    await owner.call("PUT", f"/shortlists/{link['id']}", json=body)
    await public(http, link["token"], 404)
    await owner.call("PUT", f"/shortlists/{link['id']}", json={**body, "active": True})
    await public(http, link["token"])
    # The link stops with the membership and comes back when it is renewed.
    org = {"organizationId": (await db.shortlists.find_one({"token": link["token"]}))
           ["organizationId"]}
    before = await db.subscriptions.find_one(org)
    await db.subscriptions.update_one(org, {"$set": {"suspendedAt": before["createdAt"]}})
    await public(http, link["token"], 404)
    await db.subscriptions.update_one(org, {"$set": {"suspendedAt": None}})
    await owner.call("DELETE", f"/shortlists/{link['id']}")
    await public(http, link["token"], 404)


async def test_views_count_people_and_opens(http, owner):
    a, b = await make_property(owner), await make_property(owner)
    link = await make(owner, a["id"])
    first, second = uuid.uuid4().hex, uuid.uuid4().hex
    await see(http, link["token"], first, opened=True)
    await see(http, link["token"], first, propertyId=a["id"])
    await see(http, link["token"], first, opened=True)
    await see(http, link["token"], second, opened=True, propertyId=a["id"])
    await see(http, link["token"], second, propertyId=b["id"])  # not in this link
    row = (await owner.call("GET", "/shortlists"))["items"][0]
    assert (row["opens"], row["people"], row["count"]) == (3, 2, 1) and row["lastOpenedAt"]
    detail = await owner.call("GET", f"/shortlists/{link['id']}")
    assert detail["propertyPeople"] == {a["id"]: 2}
    bad = await http.post(f"/api/v1/public/shortlists/{link['token']}/views",
                          json={"visitorId": "$bad"})
    assert bad.status_code == 422


async def test_tenants_and_roles(http, make_owner, team_plan):
    a, b = await make_owner(), await make_owner()
    prop = await make_property(a)
    link = await make(a, prop["id"])
    await b.call("GET", f"/shortlists/{link['id']}", expect=404)
    await b.call("DELETE", f"/shortlists/{link['id']}", expect=404)
    body = {"title": "steal", "propertyIds": [prop["id"]], "contact": CONTACT}
    await b.call("POST", "/shortlists", json=body, expect=404)

    for role in ("agent", "viewer"):
        await a.call("POST", "/team", json={
            "name": role, "email": f"{role}-{a.email}", "password": "password-123", "role": role})
    agent = await sign_in(http, f"agent-{a.email}", "password-123")
    viewer = await sign_in(http, f"viewer-{a.email}", "password-123")
    await viewer.call("POST", "/shortlists", json=body, expect=403)
    # Agents share only their own properties, and see only their own links.
    await agent.call("POST", "/shortlists", json=body, expect=404)
    own = await make(agent, (await make_property(agent))["id"])
    assert [i["id"] for i in (await agent.call("GET", "/shortlists"))["items"]] == [own["id"]]
    assert (await a.call("GET", "/shortlists"))["total"] == 2


async def test_properties_by_id(owner):
    a, _ = await make_property(owner), await make_property(owner)
    assert [p["id"] for p in (await owner.call("GET", f"/properties?ids={a['id']}"))["items"]] \
        == [a["id"]]
