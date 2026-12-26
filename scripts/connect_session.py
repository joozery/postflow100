"""Sign in to a browser-automation account by hand (CAPTCHA / OTP included).

Opens a visible Chromium on this computer and saves the session, encrypted.

    cd services && uv run python ../scripts/connect_session.py <account label or id>
"""

import asyncio
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent / "services" / p) for p in ("api", ".")]

from bson import ObjectId  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

from app.database.mongo import create_client, database, now  # noqa: E402
from app.services.sessions import save_session  # noqa: E402
from automation.adapters.browser_site import BrowserSiteAdapter  # noqa: E402
from automation.adapters.registry import get_adapter  # noqa: E402


async def main(name: str) -> None:
    client = create_client()
    db = database(client)
    key = {"_id": ObjectId(name)} if ObjectId.is_valid(name) else {"label": name}
    matches = await db.website_accounts.find({**key, "deletedAt": None}).to_list()
    if len(matches) > 1:
        raise SystemExit("Several accounts have this label; use the id: "
                         + ", ".join(str(a["_id"]) for a in matches))
    account = matches[0] if matches else None
    adapter = get_adapter(account["websiteKey"]) if account else None
    if not account or not isinstance(adapter, BrowserSiteAdapter):
        raise SystemExit("Not a browser-automation account")
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=False)
        context = await browser.new_context()
        page = await context.new_page()
        await page.goto(adapter.recipe.login_url)
        await asyncio.to_thread(input, "Sign in in the browser window, then press Enter: ")
        await page.goto(adapter.recipe.login_url)
        if not await page.locator(adapter.recipe.logged_in_selector).count():
            raise SystemExit("Not signed in; nothing was saved")
        state = dict(await context.storage_state())
        await browser.close()
    await save_session(db, account["organizationId"], account["_id"], state)
    await db.website_accounts.update_one(
        {"_id": account["_id"]},
        {"$set": {"status": "connected", "lastError": None, "lastCheckedAt": now()}},
    )
    await client.close()
    print("session saved")


if len(sys.argv) != 2:
    raise SystemExit(__doc__)
asyncio.run(main(sys.argv[1]))
