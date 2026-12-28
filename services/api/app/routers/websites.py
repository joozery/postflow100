import json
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

# The sites the business markets to, with why each one is not ready yet.
CATALOG = Path(__file__).resolve().parents[3] / "automation" / "sites" / "catalog.json"


# Trials a person can finish from the websites page: only their own answer is missing.
# Exclude blocked and broken sites, and those with an unconfirmed listing.
TRIAL_SITES = {"10property.com", "market2easy.com", "teedin2.com", "homeland4sale.com",
               "homeland4rent.com", "oho4sale.com"}


def needs_answer(adapter) -> bool:
    return bool(getattr(getattr(adapter, "recipe", None), "answer_image_selector", ""))


@router.get("/websites")
async def websites(principal: Auth):
    return {"items": [
        {
            "key": a.key, "name": a.name, "method": a.method.value, "isDemo": a.is_demo,
            "isTrial": getattr(a, "is_trial", False),
            "requiresAnswer": needs_answer(a),
            "usesCredits": getattr(getattr(a, "recipe", None), "uses_credits", False),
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
    items = []
    for site in data["sites"]:
        # One line can name two addresses of the same service.
        adapter = next((ADAPTERS[d] for d in site["domain"].split(" / ") if d in ADAPTERS), None)
        # "Ready" comes only from the registry: posting works and a real listing proved it.
        ready = bool(adapter) and Capability.CREATE in adapter.capabilities and not getattr(
            adapter, "is_trial", False)
        items.append({
            "domain": site["domain"], "note": site["note"],
            "key": adapter.key if adapter else None,
            "canTrial": bool(adapter and adapter.key in TRIAL_SITES
                             and getattr(adapter, "is_trial", False)
                             and Capability.CREATE in adapter.capabilities),
            "stage": "ready" if ready else site.get("stage", "waiting"),
            "reason": None if ready else site.get("reason"),
            "maxImages": getattr(getattr(adapter, "recipe", None), "max_images", 0),
        })
    return {"checkedAt": data["checkedAt"], "items": items}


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
