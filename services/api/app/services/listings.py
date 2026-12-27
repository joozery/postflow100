"""Published listings grouped by property: the page people read and the PDF they send on."""

import re
from urllib.parse import unquote, urlsplit

from bson import ObjectId

from app.database.mongo import Database, Doc
from app.models.enums import Role
from app.repositories.tenant import oid
from app.security.auth import Principal, repo
from app.services import images as image_service
from app.services.properties import properties_repo, visible_to
from automation.adapters.base import Capability
from automation.adapters.registry import get_adapter


async def visible_listings(db: Database, principal: Principal) -> Doc:
    """Agents only see listings of the properties assigned to them."""
    query: Doc = {"status": "active"}
    if principal.role == Role.AGENT:
        mine = await properties_repo(db, principal).find(
            visible_to(principal), projection={"_id": 1}
        )
        query["propertyId"] = {"$in": [p["_id"] for p in mine]}
    return query


def narrow(query: Doc, q: str = "", website: str = "", property_id: str = "") -> Doc:
    parts: list[Doc] = [query]
    if q:
        pattern = {"$regex": re.escape(q), "$options": "i"}
        parts.append({"$or": [{f: pattern} for f in ("propertyCode", "propertyTitle")]})
    if website:
        parts.append({"websiteKey": website})
    if property_id:
        parts.append({"propertyId": oid(property_id, "Property")})
    return {"$and": parts}


def site_name(website_key: str, stored: str) -> str:
    """Today's name: a stored one may still say "trial", which means nothing for a live listing."""
    adapter = get_adapter(website_key)
    return (adapter.name if adapter else stored).removesuffix(" (ทดลอง)")


def readable(url: str, longest: int = 80) -> str:
    """The address as a browser shows it: Thai instead of %E0%B8..., and not endless."""
    try:
        host = urlsplit(url).hostname or ""
        shown = url.replace(host, host.encode().decode("idna"), 1) if "xn--" in host else url
    except ValueError:  # UnicodeError included
        shown = url
    shown = unquote(shown)
    return shown if len(shown) <= longest else shown[:longest - 1] + "…"


ACTIONS = {"update": Capability.UPDATE, "renew": Capability.RENEW, "delete": Capability.DELETE}


def actions(website_key: str) -> list[str]:
    """What the website lets us do with a listing after it is published."""
    adapter = get_adapter(website_key)
    return [a for a, c in ACTIONS.items() if adapter and c in adapter.capabilities]


async def summary(db: Database, principal: Principal, visible: Doc) -> dict:
    """Totals of everything the user may see, whatever they are searching for."""
    listings = repo(db, principal, "published_listings")
    websites = await listings.aggregate([
        {"$match": visible},
        {"$group": {"_id": "$websiteKey", "name": {"$last": "$websiteName"},
                    "count": {"$sum": 1},
                    "autoRenew": {"$sum": {"$cond": [{"$eq": ["$autoRenew", True]}, 1, 0]}}}},
        {"$sort": {"_id": 1}},
    ])
    properties = await listings.aggregate([
        {"$match": visible}, {"$group": {"_id": "$propertyId"}}, {"$count": "n"},
    ])
    return {
        "listings": sum(w["count"] for w in websites),
        "properties": properties[0]["n"] if properties else 0,
        "autoRenew": sum(w["autoRenew"] for w in websites),
        "renewable": sum(w["count"] for w in websites if "renew" in actions(w["_id"])),
        "websites": [{"key": w["_id"], "name": site_name(w["_id"], w["name"]),
                      "count": w["count"]} for w in websites],
    }


async def grouped(
    db: Database, principal: Principal, query: Doc, skip: int, limit: int
) -> tuple[list[dict], int]:
    """One entry per property, the most recently published first, with all its listings."""
    listings = repo(db, principal, "published_listings")
    by_property: list[Doc] = [
        {"$match": query},
        {"$group": {"_id": "$propertyId", "latest": {"$max": "$publishedAt"}}},
    ]
    total = await listings.aggregate([*by_property, {"$count": "n"}])
    page = await listings.aggregate([
        *by_property, {"$sort": {"latest": -1, "_id": 1}}, {"$skip": skip}, {"$limit": limit},
    ])
    ids: list[ObjectId] = [row["_id"] for row in page]
    rows = await listings.find(
        {"$and": [query, {"propertyId": {"$in": ids}}]}, [("publishedAt", -1), ("_id", 1)]
    )
    homes = {p["_id"]: p for p in await properties_repo(db, principal).find({"_id": {"$in": ids}})}
    covers = {
        i["propertyId"]: i["key"]
        for i in await image_service.images_repo(db, principal).find(
            {"propertyId": {"$in": ids}, "isCover": True, "ready": True}
        )
    }
    groups = []
    for id_ in ids:
        own = [r for r in rows if r["propertyId"] == id_]
        home = homes.get(id_, {})
        rent = home.get("listingType") == "rent"
        groups.append({
            "propertyId": id_,
            "code": home.get("code") or own[0]["propertyCode"],
            "title": home.get("title") or own[0]["propertyTitle"],
            "listingType": home.get("listingType"),
            "price": home.get("rentalPrice" if rent else "salePrice"),
            "district": home.get("district"),
            "province": home.get("province"),
            "coverKey": covers.get(id_),
            "listings": [{
                **r, "actions": actions(r["websiteKey"]), "shownUrl": readable(r["url"]),
                "websiteName": site_name(r["websiteKey"], r["websiteName"]),
            } for r in own],
        })
    return groups, total[0]["n"] if total else 0
