import json
from pathlib import Path

from app.database.mongo import Database, now
from automation.adapters.base import WebsiteAdapter
from automation.adapters.browser_site import BrowserSiteAdapter
from automation.adapters.demo_website import DemoWebsiteAdapter
from automation.adapters.login_site import LoginSiteAdapter
from automation.sites import (
    banteedin108,
    besthomecondo,
    bkkasset,
    est2go,
    ezymar,
    homeland,
    hometophit,
    hyresidence,
    kaifrees,
    mall2hand,
    malldd,
    market2easy,
    myhomedd,
    onlineoops,
    prakardteedin,
    rakpaktai,
    rakpramool,
    realestate_post,
    regional_property,
    sawasdmarket,
    siamadvisor,
    silalaengnews,
    sinkaonline,
    talad,
    taladx,
    teedin2,
    teedintong,
    tenproperty,
    thaihomelist,
)

# Implemented and tested integrations, plus recipes marked `trial` until one real listing
# confirms them.
ADAPTERS: dict[str, WebsiteAdapter] = {
    a.key: a for a in [
        DemoWebsiteAdapter(),
        *(BrowserSiteAdapter(recipe)
          for recipe in (*regional_property.RECIPES, *realestate_post.RECIPES,
                         *homeland.RECIPES)),
        *(BrowserSiteAdapter(site.RECIPE)
          for site in (besthomecondo, kaifrees, est2go, teedintong, malldd, onlineoops,
                       ezymar, bkkasset, banteedin108, sawasdmarket, talad, mall2hand,
                       prakardteedin, myhomedd, siamadvisor, thaihomelist, hometophit,
                       sinkaonline, rakpaktai, tenproperty, market2easy, taladx,
                       hyresidence, teedin2, rakpramool, silalaengnews)),
    ]
}

# Sign-in verified, posting not built yet. A full recipe above always wins.
LOGIN_SITES = Path(__file__).resolve().parents[1] / "sites" / "logins.json"
for site in json.loads(LOGIN_SITES.read_text(encoding="utf-8")):
    ADAPTERS.setdefault(site["domain"], LoginSiteAdapter(site["domain"], site["loginUrl"]))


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
