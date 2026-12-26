"""Demo organization, users, properties (with generated images) and a demo account.

    cd services && uv run python ../scripts/seed_demo.py
"""

import asyncio
import secrets
import sys
from datetime import timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "services" / p) for p in ("api", ".")]

from app.config import get_settings  # noqa: E402
from app.database.mongo import create_client, database, now  # noqa: E402
from app.main import prepare_database  # noqa: E402
from app.models.enums import Role  # noqa: E402
from app.schemas.inputs import AccountIn, PropertyFields, RegisterIn  # noqa: E402
from app.security.auth import Principal  # noqa: E402
from app.services import accounts, auth, properties  # noqa: E402
from app.services.images import images_repo  # noqa: E402
from app.services.storage import get_storage  # noqa: E402

SAMPLES = [
    ("บ้านเดี่ยว 2 ชั้น ใกล้รถไฟฟ้า", "house", "sale", 6_900_000, "กรุงเทพมหานคร", "บางนา", 3),
    ("คอนโดวิวแม่น้ำ พร้อมเฟอร์นิเจอร์", "condominium", "rent", 18_000, "กรุงเทพมหานคร", "คลองสาน", 1),
    ("ทาวน์โฮม 3 ชั้น หน้ากว้าง", "townhouse", "sale", 3_450_000, "นนทบุรี", "ปากเกร็ด", 3),
    ("ที่ดินแปลงมุม ติดถนนใหญ่", "land", "sale", 12_500_000, "เชียงใหม่", "สันทราย", 0),
    ("โกดังพร้อมสำนักงาน", "warehouse", "rent", 85_000, "สมุทรปราการ", "บางพลี", 0),
    ("ออฟฟิศให้เช่า กลางเมือง", "office", "rent", 42_000, "กรุงเทพมหานคร", "สาทร", 0),
]


async def main() -> None:
    if get_settings().environment == "production":
        raise SystemExit("Refusing to seed demo data in production")
    client = create_client()
    db = database(client)
    await prepare_database(db)
    if await db.users.find_one({"email": "owner@demo.example.com"}):
        print("demo data already exists")
        await client.close()
        return

    password = secrets.token_urlsafe(12)
    owner = await auth.register(db, RegisterIn(
        name="Demo Owner", organizationName="POST100 Demo", email="owner@demo.example.com",
        password=password,
    ))
    member = await db.memberships.find_one({"userId": owner["_id"]})
    assert member
    org = member["organizationId"]
    await db.subscriptions.update_one(
        {"organizationId": org},
        {"$set": {"status": "active", "currentPeriodEnd": now() + timedelta(days=365)}},
    )
    await db.users.update_one({"_id": owner["_id"]}, {"$set": {"isSuperAdmin": True}})
    for role in ("agent", "viewer"):
        user = await auth.create_user(
            db, f"{role}@demo.example.com", password, f"Demo {role.title()}"
        )
        await auth.add_membership(db, org, user["_id"], role)
    principal = Principal(owner["_id"], org, owner["_id"], Role.OWNER, True, "Demo Owner",
                          owner["email"])

    agent = await db.users.find_one({"email": "agent@demo.example.com"})
    assert agent
    for index, (title, kind, listing, price, province, district, beds) in enumerate(SAMPLES):
        data = {
            "code": f"DEMO-{index + 1:03d}", "title": title,
            "description": f"{title} ข้อมูลตัวอย่างสำหรับทดสอบระบบ",
            "propertyType": kind, "listingType": listing, "province": province,
            "district": district, "bedrooms": beds, "bathrooms": max(beds - 1, 1),
            "usableArea": 45 + index * 30, "status": "active",
            ("rentalPrice" if listing == "rent" else "salePrice"): price,
            "assignedAgentId": str(agent["_id"]) if index < 3 else None,
        }
        doc = await properties.create(db, principal, PropertyFields.model_validate(data))
        picture_bytes = (ROOT / "scripts" / "demo-images" / f"{kind}.jpg").read_bytes()
        key = f"{org}/{doc['_id']}/{secrets.token_hex(16)}.jpeg"
        await get_storage().put(key, picture_bytes, "image/jpeg")
        await images_repo(db, principal).insert({
            "propertyId": doc["_id"], "key": key, "filename": "cover.jpg",
            "contentType": "image/jpeg", "size": len(picture_bytes), "order": 0,
            "isCover": True, "ready": True,
        })

    for label, mode in (("Demo – success", "success"),
                        ("Demo – OTP required", "verification_required")):
        await accounts.connect(db, principal, AccountIn(
            websiteKey="demo", label=label, settings={"simulation": mode},
            credentials={"username": "demo", "password": secrets.token_urlsafe(8)},
        ))
    await client.close()

    note = ROOT / ".demo-credentials"
    note.touch(mode=0o600)
    note.write_text(
        "owner@demo.example.com (owner, super admin)\nagent@demo.example.com\n"
        f"viewer@demo.example.com\npassword: {password}\n"
    )
    print(f"demo data created; sign-in details are in {note}")


asyncio.run(main())
