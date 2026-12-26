from bson import ObjectId

from app.database.mongo import Database, now
from app.security.auth import Principal


async def audit(
    db: Database, principal: Principal, action: str, target: str = "",
    target_id: ObjectId | None = None,
) -> None:
    stamp = now()
    await db.audit_logs.insert_one({
        "organizationId": principal.organization_id, "userId": principal.user_id,
        "userName": principal.name, "action": action, "target": target,
        "targetId": target_id, "createdAt": stamp, "updatedAt": stamp,
    })


async def notify(
    db: Database, organization_id: ObjectId, user_ids: set[ObjectId], kind: str,
    title: str, message: str, link: str,
) -> None:
    stamp = now()
    if user_ids:
        await db.notifications.insert_many([
            {
                "organizationId": organization_id, "userId": user_id, "kind": kind,
                "title": title, "message": message, "link": link, "readAt": None,
                "createdAt": stamp, "updatedAt": stamp,
            }
            for user_id in user_ids
        ])
