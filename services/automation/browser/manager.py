"""Isolated Chromium contexts for future browser-based adapters.

No shipped adapter uses a browser yet. Each call gets its own context, so cookies never
leak between tenants or accounts, and everything is closed even on failure.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from playwright.async_api import BrowserContext, async_playwright


@asynccontextmanager
async def isolated_context(
    storage_state: dict[str, Any] | None = None, timeout_ms: int = 30_000
) -> AsyncIterator[BrowserContext]:
    """`storage_state` must be stored encrypted (`app.security.crypto.encrypt_json`)."""
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        try:
            context = await browser.new_context(storage_state=storage_state)  # type: ignore[arg-type]
            context.set_default_timeout(timeout_ms)
            yield context
        finally:
            await browser.close()
