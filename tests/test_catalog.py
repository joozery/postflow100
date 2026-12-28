import json

from app.routers.websites import CATALOG
from automation.adapters.registry import ADAPTERS


async def test_every_website_has_a_stage_and_a_reason(owner):
    data = await owner.call("GET", "/websites/catalog")
    sites = {s["domain"]: s for s in data["items"]}
    assert len(sites) == len(data["items"])  # nothing listed twice
    assert sites["ezymar.com"] | {"stage": "ready", "reason": None, "key": "ezymar.com",
                                  "maxImages": 8} == sites["ezymar.com"]
    # Two addresses on one line still find their integration.
    assert sites["prakardteedin.com / chanood.com"]["key"] == "prakardteedin.com"
    for site in data["items"]:
        assert site["stage"] in ("ready", "testing", "waiting", "unavailable")
        if site["stage"] != "ready":
            assert site["reason"]["th"] and site["reason"]["en"], site["domain"]


def test_the_catalog_agrees_with_the_registry():
    stages = {part: site.get("stage") for site in json.loads(CATALOG.read_text())["sites"]
              for part in site["domain"].split(" / ")}
    for key, adapter in ADAPTERS.items():
        if getattr(adapter, "is_trial", False):
            assert stages[key] == "testing", key


async def test_only_trials_a_person_can_finish_are_offered():
    from app.routers.websites import catalog, websites

    items = (await catalog(None))["items"]
    trials = {s["key"] for s in items if s["canTrial"]}
    assert trials == {"10property.com", "market2easy.com"}
    assert all(s["stage"] == "testing" for s in items if s["canTrial"])
    listed = (await websites(None))["items"]
    assert {s["key"] for s in listed if s["usesCredits"]} == {"teedintong.com"}
    challenged = {s["key"] for s in listed if s["requiresAnswer"]}
    assert {"thaihomelist.com", "myhomedd.com", "10property.com",
            "market2easy.com", "taladx.com"} <= challenged
    assert trials <= challenged


def test_trial_listing_fields():
    data = {"title": "Example", "code": "A7", "description": "original",
            "listingType": "sale_rent", "rentalPrice": 9000, "salePrice": 2000000,
            "propertyType": "condominium", "province": "กรุงเทพมหานคร"}
    for key in ("พร้อมเช่า.com", "athomegroup.net"):
        adapter = ADAPTERS[key]
        assert not adapter.validate_property(data)
        assert adapter.map_property(data, {})["price"] == 9000
        assert "UNSUPPORTED_LISTING_TYPE" in adapter.validate_property(
            {**data, "listingType": "sale"})
    land = ADAPTERS["prakardteedin.com"]
    assert "UNSUPPORTED_PROPERTY_TYPE" in land.validate_property(data)
    assert not land.validate_property({**data, "propertyType": "land"})
    assert "MISSING_FIELD:floorNumber" in ADAPTERS["bkkasset.com"].validate_property(data)
    talad = ADAPTERS["talad.me"]
    custom = {"siteDescription": "revised"}
    mapped = talad.map_property(data, custom)
    assert "revised" in mapped["description"] and "A7" in mapped["description"]
    assert "9,000 บาท/เดือน" in mapped["description"]
    assert "original" in talad.map_property(data, {})["description"]
    assert "original" in data["description"] and "siteDescription" not in mapped


async def test_rental_preview_checks_only_photos_sent_to_this_site(monkeypatch):
    from unittest.mock import AsyncMock

    from app.schemas.inputs import CampaignTargets
    from app.services import publishing

    site = "athomegroup.net"
    prop = {"_id": "p", "code": "P1", "title": "Rental", "description": "Details",
            "status": "active", "listingType": "rent", "rentalPrice": 10000,
            "propertyType": "house", "province": "ตราด", "district": "เมืองตราด"}
    accounts, photos, other = AsyncMock(), AsyncMock(), AsyncMock()
    accounts.get.return_value = {"_id": "a", "label": "A", "websiteKey": site,
                                 "status": "connected"}
    other.find_one.return_value = None
    repos = {"website_accounts": accounts, "property_images": photos}
    monkeypatch.setattr(publishing, "repo", lambda db, principal, name: repos.get(name, other))
    monkeypatch.setattr(publishing, "get_property", AsyncMock(return_value=prop))
    body = CampaignTargets(propertyIds=["p"], accountIds=["a"])
    photos.aggregate.return_value = [{"_id": "p", "count": 1}]
    blocked, = await publishing.preview(None, None, body)
    assert blocked["problems"] == ["MIN_IMAGES:2"]
    match = photos.aggregate.await_args.args[0][0]["$match"]
    assert match == {"ready": True, "skipWebsites": {"$ne": site}, "propertyId": {"$in": ["p"]}}
    photos.aggregate.return_value = [{"_id": "p", "count": 2}]
    allowed, = await publishing.preview(None, None, body)
    assert allowed["problems"] == [] and allowed["payload"]["price"] == 10000
