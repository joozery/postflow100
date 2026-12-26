import json
from collections import Counter
from dataclasses import asdict
from pathlib import Path

from fastapi import APIRouter

from app.database.mongo import serialize
from app.schemas.inputs import AccountIn, CategoryIn
from app.security.auth import DB, Auth, Owner, repo
from app.services import accounts as service
from app.services.activity import audit
from automation.adapters.base import Capability
from automation.adapters.registry import ADAPTERS

router = APIRouter(tags=["integrations"])

# The sites the business markets to, with the result of the last reachability check.
CATALOG = Path(__file__).resolve().parents[3] / "automation" / "sites" / "catalog.json"


@router.get("/websites")
async def websites(principal: Auth):
    return {"items": [
        {
            "key": a.key, "name": a.name, "method": a.method.value, "isDemo": a.is_demo,
            "isTrial": getattr(a, "is_trial", False),
            "capabilities": sorted(c.value for c in a.capabilities),
            "rateLimitPerMinute": a.rate_limit_per_minute,
            "credentialFields": [asdict(f) for f in a.credential_fields],
            "settingFields": [asdict(f) for f in a.setting_fields],
            "customFields": [asdict(f) for f in a.custom_fields],
        }
        for a in ADAPTERS.values()
    ]}


@router.get("/websites/catalog")
async def catalog(principal: Auth):
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    # "Supported" comes only from the registry of implemented and tested adapters.
    def can(domain: str, capability: Capability) -> bool:
        adapter = ADAPTERS.get(domain)
        return bool(adapter) and capability in adapter.capabilities and not (
            capability == Capability.CREATE and getattr(adapter, "is_trial", False))

    items = [{**site, "supported": can(site["domain"], Capability.CREATE),
              "connectable": can(site["domain"], Capability.VALIDATE_ACCOUNT)}
             for site in data["sites"]]
    return {"checkedAt": data["checkedAt"], "items": items,
            "summary": Counter(site["status"] for site in items)}


@router.get("/accounts")
async def accounts(db: DB, principal: Auth):
    docs = await service.accounts_repo(db, principal).find(sort=[("createdAt", -1)])
    return {"items": [service.view(d) for d in docs]}


@router.post("/accounts", status_code=201)
async def connect(body: AccountIn, db: DB, principal: Owner):
    account = await service.connect(db, principal, body)
    await audit(db, principal, "account.connect", account["label"])
    return account


@router.post("/accounts/{account_id}/check")
async def check(account_id: str, db: DB, principal: Owner):
    return await service.check(db, principal, account_id)


@router.delete("/accounts/{account_id}", status_code=204)
async def disconnect(account_id: str, db: DB, principal: Owner):
    await service.disconnect(db, principal, account_id)
    await audit(db, principal, "account.disconnect", account_id)


@router.get("/categories")
async def categories(db: DB, principal: Auth):
    docs = await repo(db, principal, "property_categories").find(sort=[("name", 1)])
    return {"items": serialize(docs)}


@router.post("/categories", status_code=201)
async def create_category(body: CategoryIn, db: DB, principal: Owner):
    doc = await repo(db, principal, "property_categories").insert({"name": body.name})
    return serialize(doc)


@router.delete("/categories/{category_id}", status_code=204)
async def delete_category(category_id: str, db: DB, principal: Owner):
    repository = repo(db, principal, "property_categories")
    doc = await repository.get(category_id, what="Category")
    await repo(db, principal, "properties").update_many(
        {"categoryId": doc["_id"]}, {"categoryId": None}
    )
    # Hard delete so the unique name can be used again.
    await repository.collection.delete_one(repository.scope({"_id": doc["_id"]}))
