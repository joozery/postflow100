from app.database.mongo import Database, now
from automation.adapters.base import WebsiteAdapter
from automation.adapters.browser_site import BrowserSiteAdapter
from automation.adapters.demo_website import DemoWebsiteAdapter
from automation.sites import besthomecondo

# Only implemented and tested integrations belong here.
ADAPTERS: dict[str, WebsiteAdapter] = {
    a.key: a for a in [DemoWebsiteAdapter(), BrowserSiteAdapter(besthomecondo.RECIPE)]
}


def get_adapter(key: str) -> WebsiteAdapter | None:
    return ADAPTERS.get(key)


async def sync_registry(db: Database) -> None:
    """Mirror the code registry into `websites` and `website_capabilities`."""
    for adapter in ADAPTERS.values():
        await db.websites.update_one(
            {"key": adapter.key},
            {"$set": {"name": adapter.name, "method": adapter.method.value,
                      "isDemo": adapter.is_demo, "updatedAt": now()},
             "$setOnInsert": {"enabled": True, "createdAt": now()}},
            upsert=True,
        )
        await db.website_capabilities.delete_many(
            {"websiteKey": adapter.key,
             "capability": {"$nin": [c.value for c in adapter.capabilities]}}
        )
        for capability in adapter.capabilities:
            await db.website_capabilities.update_one(
                {"websiteKey": adapter.key, "capability": capability.value},
                {"$setOnInsert": {"createdAt": now()}}, upsert=True,
            )
