"""Fill a website's real listing form with sample data and take a picture. Never submits.

    cd services && PYTHONPATH=api:. uv run python ../scripts/dry_run_site.py taladx [out.png]
"""

import asyncio
import importlib
import io
import sys

from PIL import Image as Picture

from automation.adapters.base import Context, Image
from automation.adapters.browser_site import BrowserSiteAdapter

SAMPLE = {
    "code": "DRYRUN-1", "title": "ตัวอย่างทดสอบฟอร์ม ไม่ได้ลงประกาศ",
    "description": "ข้อความทดสอบ\nบรรทัดที่สอง", "propertyType": "condominium",
    "listingType": "sale", "salePrice": 1_000_000, "province": "กรุงเทพมหานคร",
    "district": "เขตจตุจักร", "postalCode": "10900", "address": "ที่อยู่ทดสอบ",
    "contact": {"name": "ทดสอบ", "phone": "0000000000", "email": "test@example.com"},
}


async def sample_picture() -> bytes:
    out = io.BytesIO()
    Picture.new("RGB", (2400, 1600), "#0F766E").save(out, "JPEG")
    return out.getvalue()


async def main(name: str, shot: str) -> None:
    adapter = BrowserSiteAdapter(importlib.import_module(f"automation.sites.{name}").RECIPE)
    ctx = Context(db=None, organization_id=None, account_id=None, credentials={}, settings={})  # type: ignore[arg-type]
    try:
        images = await adapter.upload_images(
            ctx, [Image("sample.jpg", "image/jpeg", sample_picture)])
        page = await adapter._page(ctx)
        await adapter._goto(page, adapter.recipe.new_listing_url)
        await adapter.fill_form(page, adapter.map_property(SAMPLE, {}), images)
        if adapter.recipe.answer_image_selector:
            question = page.locator(adapter.recipe.answer_image_selector)
            print("question box:", (await question.inner_text()).strip()[:80])
        await page.screenshot(path=shot, full_page=True)
        print("form filled, nothing submitted ->", shot)
    finally:
        await adapter.close(ctx)


asyncio.run(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "dry-run.png"))
