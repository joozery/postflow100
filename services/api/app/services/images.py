import io
import uuid

from PIL import Image, UnidentifiedImageError

from app.config import get_settings
from app.database.mongo import Database, Doc
from app.errors import ApiError
from app.repositories.tenant import TenantRepository, oid
from app.security.auth import Principal, repo
from app.services.plans import ensure_capacity
from app.services.storage import get_storage
from automation.adapters.registry import get_adapter

FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}
MAX_PIXELS = 40_000_000
MAX_PER_PROPERTY = 30


def images_repo(db: Database, principal: Principal) -> TenantRepository:
    return repo(db, principal, "property_images")


def view(image: Doc) -> dict:
    return {
        "id": str(image["_id"]), "url": get_storage().url(image["key"]),
        "filename": image["filename"], "order": image["order"], "isCover": image["isCover"],
        "size": image["size"], "skipWebsites": image.get("skipWebsites", []),
    }


async def presign(db: Database, principal: Principal, property_id, body) -> dict:
    if body.size > get_settings().max_image_bytes:
        raise ApiError(422, "FILE_TOO_LARGE", "Image is larger than the allowed size")
    images = images_repo(db, principal)
    if await images.count({"propertyId": property_id}) >= MAX_PER_PROPERTY:
        raise ApiError(422, "TOO_MANY_IMAGES", f"At most {MAX_PER_PROPERTY} images per property")
    await ensure_capacity(db, principal.organization_id, "storageMb", body.size / 1024 / 1024)
    extension = FORMATS[body.contentType].lower()
    key = f"{principal.organization_id}/{property_id}/{uuid.uuid4().hex}.{extension}"
    image = await images.insert({
        "propertyId": property_id, "key": key, "filename": body.filename,
        "contentType": body.contentType, "size": body.size, "order": 10_000,
        "isCover": False, "ready": False,
    })
    target = get_storage().upload_target(key, body.contentType, body.size)
    return {"imageId": str(image["_id"]), **target}


def inspect_image(data: bytes, content_type: str) -> tuple[int, int] | None:
    try:
        with Image.open(io.BytesIO(data)) as img:
            # DJI drones and some phones put a preview inside the JPEG; Pillow calls that MPO.
            actual = "JPEG" if img.format == "MPO" else img.format
            if actual != FORMATS[content_type] or img.width * img.height > MAX_PIXELS:
                return None
            img.verify()
            return img.width, img.height
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, SyntaxError):
        return None


async def complete(db: Database, principal: Principal, property_id, image_id: str) -> dict:
    """Trust nothing the browser said: check the stored object itself."""
    images = images_repo(db, principal)
    image = await images.get(image_id, {"propertyId": property_id}, "Image")
    storage = get_storage()
    size = await storage.size(image["key"])
    dimensions = None
    if size <= get_settings().max_image_bytes:
        dimensions = inspect_image(await storage.get(image["key"]), image["contentType"])
    if not dimensions:
        await storage.delete(image["key"])
        await images.collection.delete_one(images.scope({"_id": image["_id"]}))
        raise ApiError(422, "INVALID_IMAGE", "The file is not a valid image of that type")
    ready = await images.find({"propertyId": property_id, "ready": True})
    updated = await images.update({"_id": image["_id"]}, {
        "ready": True, "size": size, "width": dimensions[0], "height": dimensions[1],
        "order": max((i["order"] for i in ready), default=-1) + 1,
        "isCover": not any(i["isCover"] for i in ready),
    })
    assert updated
    return view(updated)


async def list_ready(images: TenantRepository, property_id) -> list[Doc]:
    return await images.find({"propertyId": property_id, "ready": True}, sort=[("order", 1)])


async def reorder(db: Database, principal: Principal, property_id, body) -> list[dict]:
    images = images_repo(db, principal)
    current = await list_ready(images, property_id)
    ids = [oid(i, "Image") for i in body.imageIds]
    if sorted(ids) != sorted(i["_id"] for i in current):
        raise ApiError(422, "INVALID_ORDER", "Provide every image of the property exactly once")
    cover = oid(body.coverId) if body.coverId else next(
        (i["_id"] for i in current if i["isCover"]), ids[0]
    )
    if cover not in ids:
        raise ApiError(422, "INVALID_COVER", "Cover image does not belong to this property")
    for order, image_id in enumerate(ids):
        await images.update({"_id": image_id}, {"order": order, "isCover": image_id == cover})
    return [view(i) for i in await list_ready(images, property_id)]


async def skip(db: Database, principal: Principal, property_id, image_id: str, body) -> dict:
    """Websites that must not receive this photo, e.g. those that forbid a phone number in it."""
    keys = list(dict.fromkeys(body.websiteKeys))
    if unknown := [k for k in keys if not get_adapter(k)]:
        raise ApiError(422, "VALIDATION_ERROR", f"Unknown website {unknown[0]}")
    images = images_repo(db, principal)
    image = await images.get(image_id, {"propertyId": property_id, "ready": True}, "Image")
    updated = await images.update({"_id": image["_id"]}, {"skipWebsites": keys})
    assert updated
    return view(updated)


async def remove(db: Database, principal: Principal, property_id, image_id: str) -> None:
    images = images_repo(db, principal)
    image = await images.get(image_id, {"propertyId": property_id}, "Image")
    await get_storage().delete(image["key"])
    await images.collection.delete_one(images.scope({"_id": image["_id"]}))
    rest = await list_ready(images, property_id)
    if image["isCover"] and rest:
        await images.update({"_id": rest[0]["_id"]}, {"isCover": True})
