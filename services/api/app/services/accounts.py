from app.config import get_settings
from app.database.mongo import Database, Doc, now, serialize
from app.errors import ApiError, not_found
from app.repositories.tenant import TenantRepository
from app.security.auth import Principal, repo
from app.security.crypto import account_context, decrypt_json, encrypt_json
from app.services.plans import ensure_capacity
from app.services.sessions import load_session, save_session
from automation.adapters.base import (
    AdapterError,
    Context,
    FieldSpec,
    VerificationRequired,
    WebsiteAdapter,
)
from automation.adapters.registry import get_adapter


def accounts_repo(db: Database, principal: Principal) -> TenantRepository:
    return repo(db, principal, "website_accounts")


def view(account: Doc) -> dict:
    """Allow-list: credentials and session data never leave the server."""
    keys = ("_id", "websiteKey", "label", "status", "lastCheckedAt", "lastError", "settings",
            "createdAt")
    return serialize({k: account.get(k) for k in keys})


def _check_fields(specs: list[FieldSpec], values: dict[str, str]) -> None:
    names = {s.name for s in specs}
    bad = [n for n in values if n not in names]
    bad += [s.name for s in specs if s.required and not values.get(s.name)]
    bad += [
        s.name for s in specs
        if s.options and values.get(s.name) and values[s.name] not in s.options
    ]
    if bad or any(len(v) > 500 for v in values.values()):
        raise ApiError(422, "VALIDATION_ERROR", "Invalid input",
                       [{"field": n, "message": "Invalid value"} for n in bad])


async def connect(db: Database, principal: Principal, body) -> dict:
    adapter = get_adapter(body.websiteKey)
    if not adapter:
        raise not_found("Website")
    _check_fields(adapter.credential_fields, body.credentials)
    _check_fields(adapter.setting_fields, body.settings)
    accounts = accounts_repo(db, principal)
    if not await accounts.find_one({"websiteKey": adapter.key}):
        await ensure_capacity(db, principal.organization_id, "websites")
    account = await accounts.insert({
        "websiteKey": adapter.key, "label": body.label, "settings": body.settings,
        "status": "pending", "lastCheckedAt": None, "lastError": None,
    })
    blob = encrypt_json(
        body.credentials, account_context(principal.organization_id, account["_id"])
    )
    await accounts.update({"_id": account["_id"]}, {"credentials": blob})
    return await check(db, principal, str(account["_id"]))


async def check(db: Database, principal: Principal, account_id: str) -> dict:
    accounts = accounts_repo(db, principal)
    account = await accounts.get(account_id, what="Account")
    adapter: WebsiteAdapter | None = get_adapter(account["websiteKey"])
    if not adapter:
        raise not_found("Website")
    ctx = Context(
        db=db, organization_id=principal.organization_id, account_id=account["_id"],
        credentials=decrypt_json(
            account["credentials"],
            account_context(principal.organization_id, account["_id"]),
        ),
        settings=account.get("settings", {}),
        step_delay=min(get_settings().demo_step_delay_seconds, 0.3),
        session_state=load_session(account),
    )
    status, error = "connected", None
    try:
        await adapter.validate_account(ctx)
    except VerificationRequired as exc:
        status, error = "verification_required", str(exc)
    except AdapterError as exc:
        status, error = "error", str(exc)
    finally:
        await adapter.close(ctx)
    if status == "connected" and ctx.session_state:
        await save_session(db, principal.organization_id, account["_id"], ctx.session_state)
    updated = await accounts.update(
        {"_id": account["_id"]},
        {"status": status, "lastError": error, "lastCheckedAt": now()},
    )
    assert updated
    return view(updated)


async def disconnect(db: Database, principal: Principal, account_id: str) -> None:
    accounts = accounts_repo(db, principal)
    account = await accounts.get(account_id, what="Account")
    # Secrets are destroyed, not merely hidden.
    await accounts.update(
        {"_id": account["_id"]}, {"status": "disconnected", "deletedAt": now()},
        unset=["credentials", "sessionState"],
    )
    jobs = repo(db, principal, "publishing_jobs")
    await jobs.collection.update_many(
        jobs.scope({"websiteAccountId": account["_id"],
                    "status": {"$in": ["scheduled", "queued", "verification_required"]}}),
        {"$set": {"status": "cancelled", "message": "Account disconnected",
                  "finishedAt": now(), "updatedAt": now()},
         "$unset": {"activeKey": ""}},
    )
