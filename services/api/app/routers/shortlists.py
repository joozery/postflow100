from fastapi import APIRouter, Query, Request

from app.schemas.common import page
from app.schemas.inputs import ShortlistIn, ShortlistViewIn
from app.security.auth import DB, Auth, Editor
from app.security.throttle import throttle
from app.services import shortlists as service
from app.services.activity import audit

router = APIRouter(tags=["shortlists"])


@router.get("/shortlists")
async def list_shortlists(
    db: DB, principal: Auth, number: int = Query(1, alias="page", ge=1),
    pageSize: int = Query(20, ge=1, le=100),
):
    repository, query = service.shortlists_repo(db, principal), service.mine(principal)
    docs = await repository.find(query, [("createdAt", -1)], (number - 1) * pageSize, pageSize)
    return page(await service.present(db, principal, docs), await repository.count(query),
                number, pageSize)


@router.post("/shortlists", status_code=201)
async def create_shortlist(body: ShortlistIn, db: DB, principal: Editor):
    doc = await service.create(db, principal, body)
    await audit(db, principal, "shortlist.create", doc["title"], doc["_id"])
    return await service.detail(db, principal, doc)


@router.get("/shortlists/{shortlist_id}")
async def get_shortlist(shortlist_id: str, db: DB, principal: Auth):
    return await service.detail(db, principal, await service.get(db, principal, shortlist_id))


@router.put("/shortlists/{shortlist_id}")
async def update_shortlist(shortlist_id: str, body: ShortlistIn, db: DB, principal: Editor):
    doc = await service.update(db, principal, shortlist_id, body)
    await audit(db, principal, "shortlist.update", doc["title"], doc["_id"])
    return await service.detail(db, principal, doc)


@router.delete("/shortlists/{shortlist_id}", status_code=204)
async def delete_shortlist(shortlist_id: str, db: DB, principal: Editor):
    doc = await service.get(db, principal, shortlist_id)
    await service.shortlists_repo(db, principal).soft_delete({"_id": doc["_id"]})
    await audit(db, principal, "shortlist.delete", doc["title"], doc["_id"])


# For customers: no sign-in, only the link.

@router.get("/public/shortlists/{token}")
async def public_shortlist(token: str, db: DB):
    return await service.public_list(db, token)


@router.get("/public/shortlists/{token}/properties/{property_id}")
async def public_property(token: str, property_id: str, db: DB):
    return await service.public_property(db, token, property_id)


@router.post("/public/shortlists/{token}/views", status_code=204)
async def record_view(token: str, body: ShortlistViewIn, db: DB, request: Request):
    address = request.client.host if request.client else ""
    await throttle(request, f"view:{address}", 120, 60)
    await service.record_view(db, token, body)
