"""Properties picked for one customer, shown on a public page behind an unguessable link."""

import secrets

from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.database.mongo import Database, Doc, now, serialize
from app.errors import not_found
from app.models.enums import PropertyStatus, Role
from app.repositories.tenant import TenantRepository, oid
from app.schemas.inputs import ShortlistIn, ShortlistViewIn
from app.security.auth import Principal, repo
from app.services import images as image_service
from app.services import properties as property_service
from app.services.plans import paid
from app.services.storage import get_storage

MAX_VISITORS = 5000  # per link; the view counter is open to the internet
COVERS = 4

# Everything a customer may see. The property's own contact is left out on purpose: it can
# be the owner of the property. The link carries the contact chosen for the customer.
PUBLIC_FIELDS = (
    "code", "title", "description", "propertyType", "listingType", "salePrice", "rentalPrice",
    "province", "district", "subdistrict", "projectName", "building", "bedrooms", "bathrooms",
    "parkingSpaces", "landArea", "usableArea", "floorNumber", "facilities", "nearbyLocations",
)
LOCATION_FIELDS = ("address", "latitude", "longitude")


def shortlists_repo(db: Database, principal: Principal) -> TenantRepository:
    return repo(db, principal, "shortlists")


def mine(principal: Principal) -> Doc:
    """Agents only see the links they made."""
    return {"createdBy": principal.user_id} if principal.role == Role.AGENT else {}


async def get(db: Database, principal: Principal, shortlist_id: str) -> Doc:
    return await shortlists_repo(db, principal).get(shortlist_id, mine(principal), "Shortlist")


async def _checked(db: Database, principal: Principal, body: ShortlistIn) -> Doc:
    """Every property must be one this person can see."""
    data = body.model_dump()
    ids = list(dict.fromkeys(oid(i, "Property") for i in body.propertyIds))
    found = await property_service.properties_repo(db, principal).count(
        {"_id": {"$in": ids}, **property_service.visible_to(principal)})
    if found != len(ids):
        raise not_found("Property")
    return {**data, "propertyIds": ids}


async def create(db: Database, principal: Principal, body: ShortlistIn) -> Doc:
    data = await _checked(db, principal, body)
    return await shortlists_repo(db, principal).insert(
        {**data, "token": secrets.token_urlsafe(16), "createdBy": principal.user_id})


async def update(db: Database, principal: Principal, shortlist_id: str, body: ShortlistIn) -> Doc:
    current = await get(db, principal, shortlist_id)
    updated = await shortlists_repo(db, principal).update(
        {"_id": current["_id"]}, await _checked(db, principal, body))
    assert updated
    return updated


async def _shown(properties: TenantRepository, ids: list[ObjectId]) -> list[Doc]:
    """What the customer sees, in the chosen order: archived and deleted ones drop out."""
    docs = {d["_id"]: d for d in await properties.find(
        {"_id": {"$in": ids}, "status": {"$ne": PropertyStatus.ARCHIVED.value}})}
    return [docs[i] for i in ids if i in docs]


async def _covers(images: TenantRepository, ids: list[ObjectId]) -> dict[ObjectId, str]:
    return {i["propertyId"]: get_storage().url(i["key"]) for i in await images.find(
        {"propertyId": {"$in": ids}, "isCover": True, "ready": True})}


async def present(db: Database, principal: Principal, docs: list[Doc]) -> list[dict]:
    """Add how many properties are shown, their covers and who opened the link."""
    stats = {row["_id"]: row for row in await repo(db, principal, "shortlist_views").aggregate([
        {"$match": {"shortlistId": {"$in": [d["_id"] for d in docs]}}},
        {"$group": {"_id": "$shortlistId", "people": {"$sum": 1}, "opens": {"$sum": "$opens"},
                    "lastOpenedAt": {"$max": "$updatedAt"}}},
    ])}
    every = list({i for d in docs for i in d["propertyIds"]})
    shown = {p["_id"] for p in await _shown(property_service.properties_repo(db, principal), every)}
    covers = await _covers(image_service.images_repo(db, principal), list(shown))
    result = []
    for doc in docs:
        ids = [i for i in doc["propertyIds"] if i in shown]
        row = stats.get(doc["_id"], {})
        result.append({
            **serialize(doc), "count": len(ids),
            "covers": [covers[i] for i in ids if i in covers][:COVERS],
            "opens": row.get("opens", 0), "people": row.get("people", 0),
            "lastOpenedAt": serialize(row.get("lastOpenedAt")),
        })
    return result


async def detail(db: Database, principal: Principal, doc: Doc) -> dict:
    """For the edit page: the properties themselves and how many people opened each."""
    found = {d["_id"]: d for d in await property_service.properties_repo(db, principal).find(
        {"_id": {"$in": doc["propertyIds"]}, **property_service.visible_to(principal)})}
    ordered = [found[i] for i in doc["propertyIds"] if i in found]
    seen = await repo(db, principal, "shortlist_views").aggregate([
        {"$match": {"shortlistId": doc["_id"]}},
        {"$unwind": "$propertyIds"},
        {"$group": {"_id": "$propertyIds", "people": {"$sum": 1}}},
    ])
    return {
        **(await present(db, principal, [doc]))[0],
        "properties": await property_service.present(db, principal, ordered),
        "propertyPeople": {str(row["_id"]): row["people"] for row in seen},
    }


async def _open(db: Database, token: str) -> Doc:
    """The link works while it is switched on and its organization is a paying member."""
    doc = await db.shortlists.find_one({"token": token, "active": True, "deletedAt": None})
    if doc and (
        await db.subscriptions.find_one(paid(doc["organizationId"]))
        or await db.users.find_one({"_id": doc["createdBy"], "isSuperAdmin": True})
    ):
        return doc
    raise not_found("Shortlist")


def _public(doc: Doc, shortlist: Doc) -> dict:
    fields = PUBLIC_FIELDS + (LOCATION_FIELDS if shortlist["showLocation"] else ())
    return {"id": str(doc["_id"]), **{f: serialize(doc.get(f)) for f in fields}}


async def _header(db: Database, shortlist: Doc) -> dict:
    organization = await db.organizations.find_one({"_id": shortlist["organizationId"]}) or {}
    logo = organization.get("logoKey")
    return {
        "title": shortlist["title"], "message": shortlist["message"],
        "contact": shortlist["contact"],
        "organization": {"name": organization.get("name", ""),
                         "logoUrl": get_storage().url(logo) if logo else None},
    }


async def public_list(db: Database, token: str) -> dict:
    shortlist = await _open(db, token)
    org = shortlist["organizationId"]
    docs = await _shown(TenantRepository(db.properties, org), shortlist["propertyIds"])
    covers = await _covers(TenantRepository(db.property_images, org), [d["_id"] for d in docs])
    return {**await _header(db, shortlist), "properties": [
        {**_public(d, shortlist), "coverUrl": covers.get(d["_id"])} for d in docs
    ]}


async def public_property(db: Database, token: str, property_id: str) -> dict:
    shortlist = await _open(db, token)
    org = shortlist["organizationId"]
    docs = await _shown(TenantRepository(db.properties, org), shortlist["propertyIds"])
    ids = [str(d["_id"]) for d in docs]
    if property_id not in ids:
        raise not_found("Property")
    index = ids.index(property_id)
    images = await image_service.list_ready(
        TenantRepository(db.property_images, org), docs[index]["_id"])
    images.sort(key=lambda i: not i["isCover"])  # the cover first, the rest in their order
    return {
        **await _header(db, shortlist),
        "property": {**_public(docs[index], shortlist),
                     "images": [get_storage().url(i["key"]) for i in images]},
        "position": index + 1, "total": len(ids),
        "previousId": ids[index - 1] if index else None,
        "nextId": ids[index + 1] if index + 1 < len(ids) else None,
    }


async def record_view(db: Database, token: str, body: ShortlistViewIn) -> None:
    shortlist = await _open(db, token)
    views = db.shortlist_views
    key = {"shortlistId": shortlist["_id"], "visitorId": body.visitorId}
    if not await views.find_one(key, {"_id": 1}) and await views.count_documents(
            {"shortlistId": shortlist["_id"]}) >= MAX_VISITORS:
        return
    stamp = now()
    change: Doc = {
        "$set": {"updatedAt": stamp},
        "$inc": {"opens": int(body.opened)},
        "$setOnInsert": {"organizationId": shortlist["organizationId"], "createdAt": stamp,
                         "deletedAt": None},
    }
    seen = next((i for i in shortlist["propertyIds"] if str(i) == body.propertyId), None)
    if seen:
        change["$addToSet"] = {"propertyIds": seen}
    try:
        await views.update_one(key, change, upsert=True)
    except DuplicateKeyError:  # the same visitor, first seen by another request just now
        await views.update_one(key, change)
