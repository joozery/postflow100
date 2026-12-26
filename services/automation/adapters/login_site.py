"""Websites where signing in is verified but posting a listing is not built yet.

The account can be connected and checked; nothing can be published. One generic
sign-in works for them: the visible form with a single password box. The password is
only sent when both the page and the form belong to the website's own domain.
Which websites are listed is in `automation/sites/logins.json`.
"""

import re
from urllib.parse import urlsplit

from playwright.async_api import Error as PlaywrightError
from playwright.async_api import Page

from automation.adapters.base import (
    Capability,
    Context,
    FieldSpec,
    Listing,
    Method,
    PermanentError,
    TransientError,
    VerificationRequired,
    WebsiteAdapter,
)
from automation.browser.manager import isolated_context

LOGIN_TEXT = re.compile(r"เข้าสู่ระบบ|ล็อกอิน|ล็อคอิน|สมาชิกเข้า|log ?in|sign ?in", re.I)
SIGNED_OUT_LINK = re.compile(
    r"href=[\"'][^\"']*(logout|log-out|signout|sign-out|log_out|mode=logout|ออกจากระบบ)", re.I)
SIGNED_OUT_TEXT = re.compile(r"ออกจากระบบ|\blog ?out\b", re.I)
LOGIN_HREF = re.compile(r"login|log-in|signin|sign-in|member\.php|mode=login", re.I)
LOGIN_PATHS = ("/login", "/member/login", "/signin", "/member.php", "/login.php")
PASSWORD = "input[type=password]:visible"  # noqa: S105 -- a CSS selector
USERNAME = ("input[type=text]:visible, input[type=email]:visible, input[type=tel]:visible, "
            "input:not([type]):visible")


def host(url: str) -> str:
    name = (urlsplit(url).hostname or "").lower().removeprefix("www.")
    try:
        return name.encode("idna").decode()
    except UnicodeError:
        return name


class LoginSiteAdapter(WebsiteAdapter):
    method = Method.BROWSER
    capabilities = frozenset({Capability.VALIDATE_ACCOUNT})
    rate_limit_per_minute = 2
    credential_fields = [
        FieldSpec("username", "Username"),
        FieldSpec("password", "Password", "password"),
    ]

    def __init__(self, domain: str, login_url: str, timeout_ms: int = 40_000):
        self.key = self.name = domain
        self.login_url, self.timeout_ms = login_url, timeout_ms
        self.form_url = ""  # where the form was found; used when adding a website

    async def _find_password(self, page: Page, own: str) -> bool:
        """The form may be on this page, behind a link, in a pop-up or at a usual address."""
        async def shown() -> bool:
            await page.wait_for_timeout(2500)
            return bool(await page.locator(PASSWORD).count())

        if await shown():
            return True
        links = await page.eval_on_selector_all(
            "a[href]", "a => a.map(x => [x.innerText.trim().slice(0, 40), x.href])")
        links = [url for text, url in links
                 if (LOGIN_TEXT.search(text) or LOGIN_HREF.search(url))
                 and url.startswith("http") and host(url) == own
                 and not re.search("register|logout|facebook|google", url, re.I)]
        origin = f"{urlsplit(page.url).scheme}://{urlsplit(page.url).netloc}"
        trigger = page.get_by_text(LOGIN_TEXT).locator("visible=true")
        try:
            if await trigger.count():
                await trigger.first.click(timeout=5000)
                if await shown():
                    return True
        except PlaywrightError:
            pass  # covered by a banner: the addresses below may still work
        for url in [*links[:2], *(origin + path for path in LOGIN_PATHS)]:
            try:
                await page.goto(url, wait_until="domcontentloaded")
            except PlaywrightError:
                continue
            if await shown():
                return True
        return False

    async def _sign_in(self, page: Page, credentials: dict[str, str]) -> bool:
        """Fill the sign-in form once. True when the website then shows us as signed in."""
        own = host(f"https://{self.key.split('/')[0]}")
        await page.goto(self.login_url, wait_until="domcontentloaded")
        if not await self._find_password(page, own):
            raise TransientError("The sign-in form was not found")
        box = page.locator(PASSWORD).first
        form = box.locator("xpath=ancestor::form[1]")
        # Two password boxes means a registration form: never fill that.
        if not await form.count() or await form.locator("input[type=password]").count() != 1:
            raise TransientError("The sign-in form did not look as expected")
        action = await form.evaluate(
            "f => new URL(f.getAttribute('action') || location.href, location.href).href")
        if host(action) != own or host(page.url) != own:
            raise PermanentError("The sign-in form leads to another domain. Nothing was sent")
        if re.search("captcha|turnstile", await form.inner_html(), re.I):
            raise VerificationRequired("The website asks for CAPTCHA at sign-in")
        name = form.locator(USERNAME)
        if not await name.count():
            raise TransientError("The sign-in form did not look as expected")
        already = await self._shows_signed_in(page)
        start = urlsplit(page.url).path
        self.form_url = page.url
        await name.first.fill(credentials["username"])
        await box.fill(credentials["password"])
        # Submit buttons first: a plain button may only be "show password".
        for selector in ("[type=submit]:visible", "input[type=image]:visible"):
            if await form.locator(selector).count():
                await form.locator(selector).first.click()
                break
        else:
            button = form.locator("button:visible").filter(has_text=LOGIN_TEXT)
            if await button.count():
                await button.first.click()
            else:
                await box.press("Enter")
        await page.wait_for_timeout(8000)
        if not already and await self._shows_signed_in(page):
            return True
        # Some sites keep "sign out" inside a closed menu but move to a dashboard.
        path = urlsplit(page.url).path
        return path != start and "dashboard" in path and not await page.locator(PASSWORD).count()

    @staticmethod
    async def _shows_signed_in(page: Page) -> bool:
        return bool(SIGNED_OUT_LINK.search(await page.content())
                    or SIGNED_OUT_TEXT.search(await page.inner_text("body")))

    async def authenticate(self, ctx: Context) -> None:
        manager = isolated_context(None, self.timeout_ms)
        context = await manager.__aenter__()
        ctx.scratch["manager"] = manager
        try:
            page = await context.new_page()
            # Some sites answer a wrong password with an alert box.
            page.on("dialog", lambda dialog: dialog.accept())
            if not await self._sign_in(page, ctx.credentials):
                raise PermanentError("Sign-in failed. Check the username and password")
        except PlaywrightError as exc:
            # The message may echo typed values, so only the type is reported.
            raise TransientError("The website did not respond as expected (sign-in)") from exc

    async def validate_account(self, ctx: Context) -> None:
        await self.authenticate(ctx)

    async def close(self, ctx: Context) -> None:
        if manager := ctx.scratch.pop("manager", None):
            await manager.__aexit__(None, None, None)

    async def create_listing(
        self, ctx: Context, payload: dict, images: list[str], idempotency_key: str
    ) -> Listing:
        raise PermanentError("Posting to this website is not built yet")
