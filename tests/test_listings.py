import io

from bson import ObjectId
from conftest import jpeg, make_property
from openpyxl import load_workbook
from PIL import Image

from app.database.mongo import now
from app.services import listings, report


async def publish(db, prop, website="demo", **changes):
    """A live listing, as the engine leaves it."""
    home = await db.properties.find_one({"_id": ObjectId(prop["id"])})
    await db.published_listings.insert_one({
        "organizationId": home["organizationId"], "propertyId": home["_id"],
        "websiteAccountId": ObjectId(), "status": "active", "websiteKey": website,
        "websiteName": website, "propertyCode": home["code"], "propertyTitle": home["title"],
        "accountLabel": "me", "externalId": "1", "url": f"https://{website}/1", "jobId": ObjectId(),
        "publishedAt": now(), "renewedAt": None, "createdAt": now(), "deletedAt": None, **changes})


async def test_listings_are_grouped_by_property(owner, make_owner, db):
    first, second = await make_property(owner, title="River house"), await make_property(owner)
    await publish(db, first)
    await publish(db, second, "kaifrees.com")
    await publish(db, second, autoRenew=True)
    await publish(db, second, "gone.com", status="removed")

    data = await owner.call("GET", "/listings/by-property")
    assert [(g["propertyId"], len(g["listings"])) for g in data["items"]] == [
        (second["id"], 2), (first["id"], 1)]
    assert data["total"] == 2
    assert data["items"][0]["price"] == 1_000_000
    # Only what the website can really do is offered.
    assert {r["websiteKey"]: r["actions"] for r in data["items"][0]["listings"]} == {
        "demo": ["update", "renew", "delete"], "kaifrees.com": []}
    assert {k: v for k, v in data["summary"].items() if k != "websites"} == {
        "listings": 3, "properties": 2, "autoRenew": 1, "renewable": 2}
    assert [(w["key"], w["count"]) for w in data["summary"]["websites"]] == [
        ("demo", 2), ("kaifrees.com", 1)]

    found = await owner.call("GET", "/listings/by-property", params={"q": "river"})
    assert [g["title"] for g in found["items"]] == ["River house"]
    assert found["summary"]["listings"] == 3  # the totals do not follow the search
    found = await owner.call("GET", "/listings/by-property", params={"website": "kaifrees.com"})
    assert [len(g["listings"]) for g in found["items"]] == [1]
    paged = await owner.call("GET", "/listings/by-property", params={"page": 2, "pageSize": 1})
    assert ([g["propertyId"] for g in paged["items"]], paged["total"]) == ([first["id"]], 2)

    stranger = await make_owner()
    assert (await stranger.call("GET", "/listings/by-property"))["total"] == 0
    await stranger.call("GET", "/listings/report", expect=404,
                        params={"propertyId": first["id"]})


async def test_agents_only_see_and_report_their_own_properties(owner, http, db, team_plan):
    from conftest import sign_in
    email = f"{ObjectId()}@test.example.com"
    await owner.call("POST", "/team", json={
        "name": "Agent", "email": email, "password": "password-123", "role": "agent"})
    agent = await sign_in(http, email, "password-123")
    prop = await make_property(owner)
    await publish(db, prop)
    data = await agent.call("GET", "/listings/by-property")
    assert (data["total"], data["summary"]["listings"]) == (0, 0)
    await agent.call("GET", "/listings/report", expect=404)


async def test_the_spreadsheet_has_one_row_per_listing(owner, make_owner, db):
    first = await make_property(owner, title="=1+1", listingType="rent", rentalPrice=9000)
    second = await make_property(owner)
    await publish(db, first)
    await publish(db, second, "kaifrees.com")
    await publish(db, second)

    async def rows(**params):
        data = await owner.call("GET", "/listings/export", params=params)
        return load_workbook(io.BytesIO(data)).worksheets[0]

    sheet = await rows()
    assert sheet.max_row == 4 and sheet["A1"].value == "รหัสทรัพย์"
    last = [c.value for c in sheet[4]]
    assert last[:4] == [first["code"], "'=1+1", "ให้เช่า", 9000]  # never run as a formula
    assert sheet["I4"].hyperlink.target == last[8] == "https://demo/1"
    assert (await rows(website="kaifrees.com")).max_row == 2
    assert (await rows(propertyId=first["id"], lang="en"))["A1"].value == "Code"
    await (await make_owner()).call("GET", "/listings/export", expect=404)


async def test_the_report_is_a_pdf_with_links_that_open(owner, db):
    prop = await make_property(owner, title="บ้านเดี่ยว <b>ริมน้ำ</b>")
    data = jpeg()
    base = f"/properties/{prop['id']}/images"
    target = await owner.call("POST", f"{base}/presign", json={
        "filename": "a.jpg", "contentType": "image/jpeg", "size": len(data)})
    await owner.http.put(target["url"].removeprefix("http://test"), content=data)
    await owner.call("POST", f"{base}/{target['imageId']}/complete")
    await publish(db, prop)
    await publish(db, prop, "bad.com", url="javascript:alert(1)")
    for lang in ("th", "en"):
        pdf = await owner.call("GET", "/listings/report",
                               params={"propertyId": prop["id"], "lang": lang})
        assert pdf.startswith(b"%PDF") and b"https://demo/1" in pdf
        assert b"javascript:" not in pdf


async def upload_logo(user, data: bytes, kind: str = "image/png") -> str:
    target = await user.call("POST", "/organization/logo/presign", json={
        "filename": "logo", "contentType": kind, "size": len(data)})
    put = await user.http.put(target["url"].removeprefix("http://test"), content=data)
    assert put.status_code == 200
    return target["key"]


def logo(color: str) -> bytes:
    """A drawing on a see-through background."""
    image, out = Image.new("RGBA", (300, 100)), io.BytesIO()
    image.paste(color, (50, 20, 250, 80))
    image.save(out, "PNG")
    return out.getvalue()


async def test_the_report_carries_the_customers_own_logo(owner, make_owner, db, monkeypatch):
    printed = []

    async def pdf(html):
        printed.append(html)
        return b"%PDF"

    monkeypatch.setattr(report, "pdf", pdf)
    await publish(db, await make_property(owner))

    async def header(data=None, kind="image/png"):
        if data:
            key = await upload_logo(owner, data, kind)
            await owner.call("POST", "/organization/logo/complete", json={"key": key})
        await owner.call("GET", "/listings/report")
        return printed[-1].split("<header>")[1].split("</header>")[0]

    plain = await header()
    assert "powered" not in plain and plain.count("<img") == 1  # our logo, once
    for data, kind, box in ((logo("navy"), "image/png", "customer-logo"),
                            (logo("white"), "image/png", "customer-logo dark"),
                            (jpeg(), "image/jpeg", "customer-logo")):
        own = await header(data, kind)
        assert f'class="{box}"' in own and "powered" in own and own.count("<img") == 2

    bad = await upload_logo(owner, b"<svg>not a png</svg>")
    await owner.call("POST", "/organization/logo/complete", json={"key": bad}, expect=422)
    stranger = await make_owner()
    taken = await upload_logo(owner, logo("navy"))
    await stranger.call("POST", "/organization/logo/complete", json={"key": taken}, expect=422)

    assert (await owner.call("GET", "/auth/me"))["organization"]["logoUrl"]
    await owner.call("DELETE", "/organization/logo")
    assert (await owner.call("GET", "/auth/me"))["organization"]["logoUrl"] is None
    assert "powered" not in await header()


async def test_the_report_escapes_text_and_says_when_it_is_cut():
    group = {"title": "<script>x</script>", "code": "A1", "price": 9000, "listingType": "rent",
             "district": None, "province": "กรุงเทพ", "coverKey": "missing", "listings": [
                 {"websiteName": "<i>w", "websiteKey": "w", "url": "https://w/?a=1&b=\"2",
                  "shownUrl": "https://w/?a=1&b=\"2",
                  "publishedAt": now(), "renewedAt": None}]}
    html = await report.build_html([group], 5, "A & B", "th")
    assert "<script>" not in html and "<i>w" not in html and "A &amp; B" in html
    assert 'href="https://w/?a=1&amp;b=&quot;2"' in html and "฿9,000/เดือน" in html
    assert "1 ทรัพย์ล่าสุดจากทั้งหมด 5" in html


def test_addresses_and_names_are_readable():
    assert listings.readable("https://a.com/%E0%B8%9A%E0%B9%89%E0%B8%B2%E0%B8%99-1") == (
        "https://a.com/บ้าน-1")
    thai = "ทรัพย์ดีอสังหาระยอง.com"
    assert listings.readable(f"https://{thai.encode('idna').decode()}/R1") == f"https://{thai}/R1"
    long = listings.readable("https://a.com/" + "x" * 200)
    assert len(long) == 80 and long.endswith("…")
    assert listings.site_name("sbaset.com", "sbaset.com (ทดลอง)") == "sbaset.com"
    assert listings.site_name("closed.com", "Closed (ทดลอง)") == "Closed"
