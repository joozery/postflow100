import re
import secrets

from bson import ObjectId

from app.database.mongo import Database, Doc, now, serialize
from app.errors import ApiError, not_found
from app.models.enums import PropertyStatus, Role
from app.repositories.tenant import TenantRepository, oid
from app.schemas.inputs import PropertyFields
from app.security.auth import Principal, repo
from app.services import images as image_service
from app.services.plans import ensure_capacity
from app.services.storage import get_storage

SORTABLE = {"updatedAt", "createdAt", "code", "title", "salePrice", "rentalPrice", "province"}


def visible_to(principal: Principal) -> Doc:
    """Agents only see the properties assigned to them."""
    return {"assignedAgentId": principal.user_id} if principal.role == Role.AGENT else {}


def properties_repo(db: Database, principal: Principal) -> TenantRepository:
    return repo(db, principal, "properties")


async def get_property(db: Database, principal: Principal, property_id: str) -> Doc:
    return await properties_repo(db, principal).get(
        property_id, visible_to(principal), "Property"
    )


def missing_for_publish(data: Doc) -> list[str]:
    missing = [
        f for f in ("title", "description", "propertyType", "listingType", "province", "district")
        if not data.get(f)
    ]
    prices = {"rent": ["rentalPrice"], "sale_rent": ["salePrice", "rentalPrice"]}
    if deal := data.get("listingType"):
        missing += [p for p in prices.get(deal, ["salePrice"]) if not data.get(p)]
    return missing


def _require_complete(doc: Doc) -> None:
    if doc.get("status") == PropertyStatus.ACTIVE and (missing := missing_for_publish(doc)):
        raise ApiError(
            422, "INCOMPLETE_PROPERTY", "Fill in the required fields before activating",
            [{"field": f, "message": "Required"} for f in missing],
        )


async def _references(db: Database, principal: Principal, data: Doc) -> None:
    """Ids supplied by the client must belong to the same organization."""
    if data.get("categoryId"):
        category = await repo(db, principal, "property_categories").get(
            data["categoryId"], what="Category"
        )
        data["categoryId"] = category["_id"]
    if principal.role == Role.AGENT:
        data.pop("assignedAgentId", None)
    elif data.get("assignedAgentId"):
        member = await repo(db, principal, "memberships").find_one(
            {"userId": oid(data["assignedAgentId"], "Member")}
        )
        if not member:
            raise not_found("Member")
        data["assignedAgentId"] = member["userId"]


def new_code() -> str:
    return f"P-{now():%y%m}-{secrets.token_hex(3).upper()}"


async def free_code(repository: TenantRepository, code: str, own_id: ObjectId | None = None) -> str:
    """The code itself, or with the next free number when a property has it: A1, A1-2, A1-3."""
    async def taken(value: str) -> bool:
        return bool(await repository.find_one({"code": value, "_id": {"$ne": own_id}}))

    if not await taken(code):
        return code
    base, number = code, 2
    # A copy of a copy counts on from the first one, instead of becoming A1-2-2.
    if (match := re.fullmatch(r"(.+)-\d{1,4}", code)) and await repository.find_one(
            {"code": match[1]}):
        base = match[1]
    while await taken(result := f"{base[:35]}-{number}"):
        number += 1
    return result


async def create(db: Database, principal: Principal, body: PropertyFields) -> Doc:
    await ensure_capacity(db, principal.organization_id, "properties")
    data = body.model_dump(exclude_unset=True)
    await _references(db, principal, data)
    repository = properties_repo(db, principal)
    data["code"] = await free_code(repository, data.get("code") or new_code())
    data["status"] = data.get("status") or PropertyStatus.DRAFT
    if principal.role == Role.AGENT:
        data["assignedAgentId"] = principal.user_id
    else:
        data.setdefault("assignedAgentId", None)
    data["createdBy"] = principal.user_id
    _require_complete(data)
    return await repository.insert(data)


async def update(db: Database, principal: Principal, property_id: str, body: PropertyFields) -> Doc:
    current = await get_property(db, principal, property_id)
    data = body.model_dump(exclude_unset=True)
    for key in ("code", "status"):
        if not data.get(key):
            data.pop(key, None)
    await _references(db, principal, data)
    _require_complete({**current, **data})
    repository = properties_repo(db, principal)
    if "code" in data:
        data["code"] = await free_code(repository, data["code"], current["_id"])
    updated = await repository.update({"_id": current["_id"]}, data)
    assert updated
    return updated


async def duplicate(db: Database, principal: Principal, property_id: str) -> Doc:
    source = await get_property(db, principal, property_id)
    await ensure_capacity(db, principal.organization_id, "properties")
    skip = {"_id", "createdAt", "updatedAt", "organizationId", "deletedAt"}
    data = {k: v for k, v in source.items() if k not in skip}
    repository = properties_repo(db, principal)
    data.update(code=await free_code(repository, source["code"]), status=PropertyStatus.DRAFT,
                createdBy=principal.user_id)
    copy = await repository.insert(data)
    images = image_service.images_repo(db, principal)
    storage = get_storage()
    for image in await image_service.list_ready(images, source["_id"]):
        await ensure_capacity(
            db, principal.organization_id, "storageMb", image["size"] / 1024 / 1024
        )
        folder = f"{principal.organization_id}/{copy['_id']}"
        key = f"{folder}/{secrets.token_hex(16)}.{image['key'].rsplit('.', 1)[-1]}"
        await storage.put(key, await storage.get(image["key"]), image["contentType"])
        await images.insert({
            **{k: v for k, v in image.items() if k not in skip},
            "propertyId": copy["_id"], "key": key,
        })
    return copy


async def present(db: Database, principal: Principal, docs: list[Doc]) -> list[dict]:
    """Add cover image and publishing progress to a page of properties."""
    ids: list[ObjectId] = [d["_id"] for d in docs]
    covers = {
        i["propertyId"]: get_storage().url(i["key"])
        for i in await image_service.images_repo(db, principal).find(
            {"propertyId": {"$in": ids}, "isCover": True, "ready": True}
        )
    }
    progress = {
        row["_id"]: row
        for row in await repo(db, principal, "publishing_jobs").aggregate([
            {"$match": {"propertyId": {"$in": ids}, "action": "publish",
                        "status": {"$ne": "cancelled"}}},
            {"$sort": {"createdAt": -1}},
            {"$group": {"_id": {"p": "$propertyId", "a": "$websiteAccountId"},
                        "status": {"$first": "$status"}}},
            {"$group": {"_id": "$_id.p", "total": {"$sum": 1}, "success": {"$sum": {
                "$cond": [{"$eq": ["$status", "success"]}, 1, 0]}}}},
        ])
    }
    result = []
    for doc in docs:
        row = progress.get(doc["_id"], {})
        result.append({
            **serialize(doc),
            "coverUrl": covers.get(doc["_id"]),
            "publishing": {"success": row.get("success", 0), "total": row.get("total", 0)},
        })
    return result


async def search_query(principal: Principal, **filters) -> Doc:
    query: Doc = dict(visible_to(principal))
    for field in ("propertyType", "listingType", "status"):
        if filters.get(field):
            query[field] = filters[field]
    if filters.get("q"):
        pattern = {"$regex": re.escape(filters["q"]), "$options": "i"}
        query["$or"] = [{f: pattern} for f in ("code", "title", "province", "district")]
    return query
