"""Local storage driver endpoints (stand-ins for R2 presigned URLs) and the demo site."""

from html import escape

from fastapi import APIRouter, Request, Response
from fastapi.responses import HTMLResponse

from app.errors import ApiError, not_found
from app.security.auth import DB
from app.services.storage import LocalStorage, check_signature, get_storage

router = APIRouter(tags=["files"])
TYPES = {"jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"}


def _local() -> LocalStorage:
    storage = get_storage()
    if not isinstance(storage, LocalStorage):
        raise not_found()
    return storage


@router.put("/files/{key:path}", status_code=200)
async def upload(key: str, exp: int, sig: str, size: int, request: Request):
    storage = _local()
    check_signature("PUT", key, exp, sig, str(size))
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > size:
            raise ApiError(413, "FILE_TOO_LARGE", "Upload is larger than declared")
    await storage.put(key, bytes(data), request.headers.get("content-type", ""))
    return {}


@router.get("/files/{key:path}")
async def download(key: str, exp: int, sig: str):
    storage = _local()
    check_signature("GET", key, exp, sig)
    return Response(
        await storage.get(key), media_type=TYPES.get(key.rsplit(".", 1)[-1]),
        headers={"Cache-Control": "private, max-age=3600",
                 "X-Content-Type-Options": "nosniff"},
    )


@router.get("/demo-site/listings/{external_id}", response_class=HTMLResponse)
async def demo_listing(external_id: str, db: DB):
    row = await db.demo_remote_listings.find_one({"externalId": external_id})
    if not row:
        raise not_found("Listing")
    title = escape(str(row["payload"].get("title", "")))
    price = escape(str(row["payload"].get("price", "")))
    return HTMLResponse(
        "<!doctype html><meta charset='utf-8'><meta name='robots' content='noindex'>"
        "<body style='font-family:sans-serif;max-width:40rem;margin:3rem auto'>"
        "<p style='background:#fef3c7;padding:.75rem'><b>DEMO / SIMULATED LISTING</b> — "
        "this is not a real website. Nothing was published anywhere.</p>"
        f"<h1>{title}</h1><p>{price} THB</p><p>{escape(external_id)}</p></body>"
    )
