import asyncio
from typing import Annotated

from fastapi import APIRouter, Query, Response, UploadFile

from app.database.mongo import serialize
from app.errors import ApiError
from app.models.enums import ListingType, PropertyStatus, PropertyType
from app.repositories.tenant import oid
from app.schemas.common import page
from app.schemas.inputs import BulkIn, MapLinkIn, OrderIn, PresignIn, PropertyFields, SkipIn
from app.security.auth import DB, Auth, Editor
from app.services import excel, images, maps
from app.services import properties as service
from app.services.activity import audit

router = APIRouter(prefix="/properties", tags=["properties"])


def _xlsx(data: bytes, name: str) -> Response:
    return Response(data, media_type=excel.XLSX,
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})


@router.get("")
async def list_properties(
    db: DB, principal: Auth, q: str = Query("", max_length=100),
    propertyType: PropertyType | None = None, listingType: ListingType | None = None,
    status: PropertyStatus | None = None, sort: str = "updatedAt", order: str = "desc",
    ids: Annotated[list[str], Query(max_length=50)] = [],  # noqa: B006 - never changed
    number: int = Query(1, alias="page", ge=1), pageSize: int = Query(20, ge=1, le=100),
):
    query = await service.search_query(
        principal, q=q, propertyType=propertyType, listingType=listingType, status=status
    )
    if ids:
        query["_id"] = {"$in": [oid(i, "Property") for i in ids]}
    repository = service.properties_repo(db, principal)
    field = sort if sort in service.SORTABLE else "updatedAt"
    direction = 1 if order == "asc" else -1
    docs = await repository.find(
        query, sort=[(field, direction), ("_id", direction)],
        skip=(number - 1) * pageSize, limit=pageSize,
    )
    return page(await service.present(db, principal, docs), await repository.count(query),
                number, pageSize)


@router.post("", status_code=201)
async def create_property(body: PropertyFields, db: DB, principal: Editor):
    doc = await service.create(db, principal, body)
    await audit(db, principal, "property.create", doc["code"], doc["_id"])
    return serialize(doc)


@router.post("/map-location")
async def map_location(body: MapLinkIn, principal: Editor):
    """Turn a pasted Google Maps link into coordinates."""
    latitude, longitude = await maps.locate(body.text)
    return {"latitude": latitude, "longitude": longitude}


@router.get("/export")
async def export_properties(db: DB, principal: Editor):
    docs = await service.properties_repo(db, principal).find(
        service.visible_to(principal), sort=[("createdAt", -1)], limit=5000
    )
    return _xlsx(await asyncio.to_thread(excel.build_workbook, docs), "properties.xlsx")


@router.get("/import-template")
async def import_template(principal: Editor):
    return _xlsx(excel.build_workbook([]), "post100-import-template.xlsx")


@router.post("/import")
async def import_properties(file: UploadFile, db: DB, principal: Editor):
    data = await file.read(excel.MAX_BYTES + 1)
    if len(data) > excel.MAX_BYTES:
        raise ApiError(422, "FILE_TOO_LARGE", "The file is larger than 5 MB")
    valid, errors = await asyncio.to_thread(excel.parse_workbook, data)
    created, renamed = 0, []
    for row, body in valid:
        try:
            doc = await service.create(db, principal, body)
            created += 1
            if body.code and doc["code"] != body.code:
                renamed.append({"row": row, "from": body.code, "to": doc["code"]})
        except ApiError as exc:
            errors.append({"row": row, "message": exc.message})
        except Exception as exc:
            if type(exc).__name__ != "DuplicateKeyError":
                raise
            errors.append({"row": row, "message": "Property code already exists"})
    await audit(db, principal, "property.import", f"{created} rows")
    return {"created": created, "renamed": renamed,
            "errors": sorted(errors, key=lambda e: e["row"])}


@router.post("/bulk")
async def bulk(body: BulkIn, db: DB, principal: Editor):
    repository = service.properties_repo(db, principal)
    done, errors = 0, []
    for property_id in body.ids:
        try:
            doc = await service.get_property(db, principal, property_id)
            if body.action == "delete":
                await _delete(db, principal, doc)
            else:
                status = "archived" if body.action == "archive" else "active"
                if status == "active" and service.missing_for_publish(doc):
                    raise ApiError(422, "INCOMPLETE_PROPERTY", f"{doc['code']} is incomplete")
                await repository.update({"_id": doc["_id"]}, {"status": status})
            done += 1
        except ApiError as exc:
            errors.append({"id": property_id, "message": exc.message})
    await audit(db, principal, f"property.bulk_{body.action}", f"{done} items")
    return {"done": done, "errors": errors}


@router.get("/{property_id}")
async def get_property(property_id: str, db: DB, principal: Auth):
    doc = await service.get_property(db, principal, property_id)
    ready = await images.list_ready(images.images_repo(db, principal), doc["_id"])
    return {**serialize(doc), "images": [images.view(i) for i in ready],
            "missingForPublish": service.missing_for_publish(doc)}


@router.patch("/{property_id}")
async def update_property(property_id: str, body: PropertyFields, db: DB, principal: Editor):
    return serialize(await service.update(db, principal, property_id, body))


async def _delete(db, principal, doc) -> None:
    jobs = service.repo(db, principal, "publishing_jobs")
    listings = service.repo(db, principal, "published_listings")
    if await jobs.find_one({"propertyId": doc["_id"], "activeKey": {"$exists": True}}) \
            or await listings.find_one({"propertyId": doc["_id"], "status": "active"}):
        raise ApiError(409, "PROPERTY_IN_USE",
                       f"Cancel jobs and remove listings of {doc['code']} first")
    await service.properties_repo(db, principal).soft_delete({"_id": doc["_id"]})
    await audit(db, principal, "property.delete", doc["code"], doc["_id"])


@router.delete("/{property_id}", status_code=204)
async def delete_property(property_id: str, db: DB, principal: Editor):
    await _delete(db, principal, await service.get_property(db, principal, property_id))


@router.post("/{property_id}/duplicate", status_code=201)
async def duplicate_property(property_id: str, db: DB, principal: Editor):
    doc = await service.duplicate(db, principal, property_id)
    await audit(db, principal, "property.duplicate", doc["code"], doc["_id"])
    return serialize(doc)


@router.post("/{property_id}/images/presign", status_code=201)
async def presign_image(property_id: str, body: PresignIn, db: DB, principal: Editor):
    doc = await service.get_property(db, principal, property_id)
    return await images.presign(db, principal, doc["_id"], body)


@router.post("/{property_id}/images/{image_id}/complete")
async def complete_image(property_id: str, image_id: str, db: DB, principal: Editor):
    doc = await service.get_property(db, principal, property_id)
    return await images.complete(db, principal, doc["_id"], image_id)


@router.put("/{property_id}/images/order")
async def order_images(property_id: str, body: OrderIn, db: DB, principal: Editor):
    doc = await service.get_property(db, principal, property_id)
    return await images.reorder(db, principal, doc["_id"], body)


@router.put("/{property_id}/images/{image_id}/skip")
async def skip_image(
    property_id: str, image_id: str, body: SkipIn, db: DB, principal: Editor
):
    doc = await service.get_property(db, principal, property_id)
    return await images.skip(db, principal, doc["_id"], image_id, body)


@router.delete("/{property_id}/images/{image_id}", status_code=204)
async def delete_image(property_id: str, image_id: str, db: DB, principal: Editor):
    doc = await service.get_property(db, principal, property_id)
    await images.remove(db, principal, doc["_id"], image_id)
