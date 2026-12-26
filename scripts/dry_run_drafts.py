"""Fill draft recipes with a property and take pictures. Every request that could send
data is blocked after sign-in, so nothing can be posted.

    cd services && PYTHONPATH=api:. uv run python ../scripts/dry_run_drafts.py \
        data.json creds.json outdir kaifrees ...

data.json: the property. creds.json: {"site": {"username": "", "password": ""}}.
"""

import asyncio
import importlib
import json
import sys
from pathlib import Path

from automation.adapters.base import Context, Image
from automation.adapters.browser_site import BrowserSiteAdapter


async def run(name: str, data: dict, creds: dict, photos: list[Path], out: Path) -> None:
    recipe = importlib.import_module(f"automation.sites.{name}").RECIPE
    adapter = BrowserSiteAdapter(recipe, 30_000)
    ctx = Context(None, None, None, creds[name], {})  # type: ignore[arg-type]
    blocked: list[str] = []

    async def reads_only(route):
        # Some drop-downs are filled by a POST that only reads.
        lookup = route.request.url.split("?")[0].rsplit("/", 1)[-1].startswith("get-")
        lookup = lookup or "depdrop_" in (route.request.post_data or "")
        if route.request.method in ("GET", "HEAD", "OPTIONS") or lookup:
            await route.continue_()
        else:
            blocked.append(f"{route.request.method} {route.request.url.split('?')[0]}")
            await route.abort()

    def loader(path: Path):
        async def load() -> bytes:
            return path.read_bytes()  # noqa: ASYNC240 -- a one-off command line tool
        return load

    step = "sign-in"
    try:
        await adapter.authenticate(ctx)
        step = "open form"
        page = await adapter._page(ctx)
        await page.route("**/*", reads_only)
        images = await adapter.upload_images(
            ctx, [Image(p.name, "image/jpeg", loader(p)) for p in photos])
        await adapter._goto(page, recipe.new_listing_url)
        await page.wait_for_timeout(3000)
        step = "fill"
        await adapter.fill_form(page, adapter.map_property(data, {}), images)
        await page.wait_for_timeout(3000)
        await page.screenshot(path=out / f"{name}.png", full_page=True)
        print(name, "submit buttons found:", await page.locator(recipe.submit_selector).count())
        values = await page.evaluate(
            "() => [...document.querySelectorAll('input,select,textarea')]"
            ".filter(e => !['hidden','password','file','search'].includes(e.type) && e.value)"
            ".map(e => (e.name || e.dataset.a || e.id) + '=' + "
            "(e.options ? e.selectedOptions[0]?.text : e.value).slice(0, 40))")
        print(name, "filled:", values)
    except Exception as exc:
        print(name, "stopped at", step, type(exc).__name__, str(exc).splitlines()[0][:160])
    finally:
        print(name, "blocked requests:", sorted(set(blocked))[:6])
        await adapter.close(ctx)


async def main(data_file: str, creds_file: str, out: str, *names: str) -> None:
    data = json.loads(Path(data_file).read_text())  # noqa: ASYNC240
    creds = json.loads(Path(creds_file).read_text())  # noqa: ASYNC240
    photos = [Path(p) for p in data.pop("photos", [])]  # noqa: ASYNC240
    for name in names:
        await run(name, data, creds, photos, Path(out))


asyncio.run(main(*sys.argv[1:]))
