"""Contexts are isolated. Skipped when Chromium is not installed."""

import pytest
from playwright.async_api import Error

from automation.browser.manager import isolated_context


async def test_contexts_do_not_share_cookies():
    cookie = {"name": "s", "value": "1", "url": "http://example.invalid"}
    try:
        async with isolated_context() as first, isolated_context() as second:
            await first.add_cookies([cookie])
            assert len(await first.cookies()) == 1
            assert await second.cookies() == []
    except Error as exc:
        if "Executable doesn't exist" in str(exc):
            pytest.skip("run: uv run playwright install chromium")
        raise
