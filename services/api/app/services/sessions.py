"""Browser sessions (cookies) of website accounts, always encrypted at rest."""

from bson import ObjectId

from app.database.mongo import Database, Doc, now
from app.security.crypto import account_context, decrypt_json, encrypt_json


def load_session(account: Doc) -> dict | None:
    blob = account.get("sessionState")
    context = account_context(account["organizationId"], account["_id"])
    return decrypt_json(blob, context) if blob else None


async def save_session(
    db: Database, organization_id: ObjectId, account_id: ObjectId, state: dict
) -> None:
    blob = encrypt_json(state, account_context(organization_id, account_id))
    await db.website_accounts.update_one(
        # `deletedAt: None`: never write a session back to a disconnected account.
        {"_id": account_id, "organizationId": organization_id, "deletedAt": None},
        {"$set": {"sessionState": blob, "updatedAt": now()}},
    )
