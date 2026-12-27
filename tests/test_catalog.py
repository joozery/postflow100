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
