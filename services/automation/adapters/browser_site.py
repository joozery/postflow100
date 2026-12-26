"""Generic adapter for websites without an API: a real browser fills in their forms.

One website = one `SiteRecipe` (URLs and selectors). Creating and verifying always
work; renew and delete exist only when the recipe has their selectors.

CAPTCHA / OTP are detected and handed to a person, never solved or bypassed. A typed
CAPTCHA or question is shown to the account owner, who types the answer; the browser waits.
"""

import asyncio
import html
import io
import re
import tempfile
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import quote, urljoin

from PIL import Image as Picture
from PIL import ImageOps
from playwright.async_api import Error as PlaywrightError
from playwright.async_api import Page

from automation.adapters.base import (
    Capability,
    Context,
    FieldSpec,
    Image,
    Listing,
    Method,
    PermanentError,
    TransientError,
    UncertainSubmission,
    VerificationRequired,
    WebsiteAdapter,
)
from automation.browser.manager import isolated_context

CHALLENGES = (
    "iframe[src*='recaptcha/api2/bframe'], .g-recaptcha:not([data-size=invisible]), "
    "iframe[src*='hcaptcha.com'], iframe[src*='challenges.cloudflare.com'], "
    "input[autocomplete='one-time-code']"
)


def shrink(data: bytes, max_side: int) -> bytes:
    """Upright, at most `max_side` pixels, JPEG, and without the camera's GPS data."""
    with Picture.open(io.BytesIO(data)) as source:
        image = ImageOps.exif_transpose(source).convert("RGBA")
    image.thumbnail((max_side, max_side))
    flat = Picture.new("RGB", image.size, "white")
    flat.paste(image, mask=image)
    out = io.BytesIO()
    flat.save(out, "JPEG", quality=85)
    return out.getvalue()


@dataclass(frozen=True)
class FormField:
    selector: str
    source: str  # key of the mapped payload
    kind: str = "fill"  # fill | select | check | ckeditor
    values: dict[str, str] = field(default_factory=dict)  # our value -> website's value
    fixed: str = ""  # always this value, whatever the property says


@dataclass(frozen=True)
class SiteRecipe:
    key: str
    name: str
    login_url: str
    username_selector: str
    password_selector: str
    login_submit_selector: str
    logged_in_selector: str  # only present when signed in
    new_listing_url: str
    fields: tuple[FormField, ...]
    submit_selector: str
    success_selector: str  # shown after a successful submission
    my_listings_url: str
    listing_link_selector: str  # links on "my listings"; their text must contain the code
    image_input_selector: str = ""  # one box that takes every image
    image_inputs: tuple[str, ...] = ()  # or one box per image
    max_image_side: int = 1600
    # Renew and delete happen on the listing's own page, e.g. "https://site/ad/{id}".
    listing_url: str = ""
    renew_selector: str = ""
    renewed_selector: str = ""  # shown once the renewal is accepted
    delete_selector: str = ""
    delete_confirm_selector: str = ""  # a second button, when the site asks "are you sure?"
    deleted_selector: str = ""
    challenge_selector: str = CHALLENGES
    # A CAPTCHA picture or "what is 2 + 3" label, and the box its answer goes into.
    answer_image_selector: str = ""
    answer_input_selector: str = ""
    # Clicked in order before the listing form appears (category, province, "next").
    before_form: tuple[str, ...] = ()
    rate_limit_per_minute: int = 2


class BrowserSiteAdapter(WebsiteAdapter):
    method = Method.BROWSER
    credential_fields = [
        FieldSpec("username", "Username"),
        FieldSpec("password", "Password", "password"),
    ]

    def __init__(self, recipe: SiteRecipe, timeout_ms: int = 30_000):
        self.recipe, self.timeout_ms = recipe, timeout_ms
        self.key, self.name = recipe.key, recipe.name
        self.rate_limit_per_minute = recipe.rate_limit_per_minute
        self.capabilities = frozenset({
            Capability.VALIDATE_ACCOUNT, Capability.VALIDATE_PROPERTY, Capability.CREATE,
            Capability.VERIFY, Capability.GET_URL,
            *([Capability.UPLOAD_IMAGES]
              if recipe.image_input_selector or recipe.image_inputs else []),
            *([Capability.RENEW] if recipe.listing_url and recipe.renew_selector
              and recipe.renewed_selector else []),
            *([Capability.DELETE] if recipe.listing_url and recipe.delete_selector
              and recipe.deleted_selector else []),
        })

    def map_property(self, data: dict, custom: dict[str, str]) -> dict:
        price = data.get("rentalPrice" if data.get("listingType") == "rent" else "salePrice")
        # The code is written into the listing so it can be found again later.
        description = f"{data.get('description', '')}\n\nรหัสทรัพย์: {data.get('code', '')}"
        contact = data.get("contact") or {}
        flat = {f"contact{key[0].upper()}{key[1:]}": value for key, value in contact.items()}
        return {**data, **flat, "price": int(price) if price else "",
                "description": description, **custom}

    @staticmethod
    def _code(ctx: Context) -> re.Pattern[str]:
        """Whole-code match, so AB-1 does not match AB-10."""
        return re.compile(rf"(?<![\w-]){re.escape(ctx.reference)}(?![\w-])")

    async def _goto(self, page: Page, url: str) -> None:
        response = await page.goto(url)
        if response and response.status == 429:
            raise TransientError("The website asked us to slow down")
        await self._check_challenge(page)

    async def _check_challenge(self, page: Page) -> None:
        if await page.locator(self.recipe.challenge_selector).locator("visible=true").count():
            raise VerificationRequired(
                "The website asks for CAPTCHA or OTP. Sign in yourself, then resume"
            )

    async def _answer_challenge(self, page: Page, ctx: Context) -> None:
        """Let a person answer the typed CAPTCHA. It is never read by a program."""
        recipe = self.recipe
        if not recipe.answer_input_selector:
            return
        if not await page.locator(recipe.answer_input_selector).locator("visible=true").count():
            return
        answer = None
        if ctx.ask_human:
            picture = await page.locator(recipe.answer_image_selector).screenshot()
            answer = await ctx.ask_human(picture)
        if not answer:
            raise VerificationRequired("Nobody answered the CAPTCHA in time. Resume to try again")
        await page.fill(recipe.answer_input_selector, answer)

    async def _page(self, ctx: Context) -> Page:
        if "page" not in ctx.scratch:
            manager = isolated_context(ctx.session_state, self.timeout_ms)
            ctx.scratch["manager"] = manager
            context = await manager.__aenter__()
            ctx.scratch["page"] = await context.new_page()
        return ctx.scratch["page"]

    async def close(self, ctx: Context) -> None:
        if directory := ctx.scratch.pop("directory", None):
            directory.cleanup()
        ctx.scratch.pop("page", None)
        if manager := ctx.scratch.pop("manager", None):
            await manager.__aexit__(None, None, None)

    async def authenticate(self, ctx: Context) -> None:
        recipe = self.recipe
        try:
            page = await self._page(ctx)
            await self._goto(page, recipe.login_url)
            if not await page.locator(recipe.logged_in_selector).count():
                await page.fill(recipe.username_selector, ctx.credentials["username"])
                await page.fill(recipe.password_selector, ctx.credentials["password"])
                await self._answer_challenge(page, ctx)
                await page.click(recipe.login_submit_selector)
                await page.wait_for_load_state("networkidle")
                await self._check_challenge(page)
                if not await page.locator(recipe.logged_in_selector).count():
                    raise PermanentError("Sign-in failed. Check the username and password")
            ctx.session_state = dict(await page.context.storage_state())
        except PlaywrightError as exc:
            # The message may echo typed values, so only the type is reported.
            raise TransientError("The website did not respond as expected (sign-in)") from exc

    async def validate_account(self, ctx: Context) -> None:
        await self.authenticate(ctx)

    async def upload_images(self, ctx: Context, images: list[Image]) -> list[str]:
        """Stage files on disk; the website receives them with the form."""
        directory = tempfile.TemporaryDirectory(prefix="post100-")
        ctx.scratch["directory"] = directory
        paths = []
        for index, image in enumerate(images):
            path = Path(directory.name) / f"{index:02d}.jpg"
            data = await asyncio.to_thread(shrink, await image.load(), self.recipe.max_image_side)
            path.write_bytes(data)
            paths.append(str(path))
        return paths

    async def fill_form(self, page: Page, payload: dict, images: list[str]) -> None:
        """Everything up to, but not including, the submit button."""
        recipe = self.recipe
        for selector in recipe.before_form:
            await page.click(selector)
        for form in recipe.fields:
            value = form.fixed or str(payload.get(form.source) or "")
            if not value:
                continue
            value = form.values.get(value, value)
            if form.kind == "select":
                await page.select_option(form.selector, value)
            elif form.kind == "check":
                await page.check(form.selector)
            elif form.kind == "ckeditor":  # a rich text box; `selector` is the textarea id
                name = form.selector.lstrip("#")
                await page.wait_for_function(
                    "n => window.CKEDITOR?.instances[n]?.status === 'ready'", arg=name)
                await page.evaluate(
                    "([n, v]) => window.CKEDITOR.instances[n].setData(v)",
                    [name, html.escape(value).replace("\n", "<br>")])
            else:
                await page.fill(form.selector, value)
        if images and recipe.image_input_selector:
            await page.set_input_files(recipe.image_input_selector, images)
        for selector, path in zip(recipe.image_inputs, images, strict=False):
            await page.set_input_files(selector, path)

    async def create_listing(
        self, ctx: Context, payload: dict, images: list[str], idempotency_key: str
    ) -> Listing:
        recipe = self.recipe
        try:
            page = await self._page(ctx)
            await self._goto(page, recipe.new_listing_url)
            await self.fill_form(page, payload, images)
            await self._check_challenge(page)
            await self._answer_challenge(page, ctx)
        except PlaywrightError as exc:
            raise TransientError("The listing form did not look as expected") from exc
        # From the click on, a failure no longer means "not submitted".
        try:
            await page.click(recipe.submit_selector)
            await page.locator(recipe.success_selector).wait_for()
            found = await self.find_listing(ctx, idempotency_key)
        except PlaywrightError as exc:
            raise UncertainSubmission("No confirmation after submitting") from exc
        except VerificationRequired as exc:
            raise UncertainSubmission("Verification appeared after submitting") from exc
        if not found:
            raise UncertainSubmission("Submitted, but not yet visible in my listings")
        return found

    async def find_listing(self, ctx: Context, idempotency_key: str) -> Listing | None:
        """Only the first page of "my listings" is read: newest listings come first."""
        page = await self._page(ctx)
        await self._goto(page, self.recipe.my_listings_url)
        if not await page.locator(self.recipe.logged_in_selector).count():
            raise TransientError("Signed out while verifying")
        link = page.locator(self.recipe.listing_link_selector).filter(has_text=self._code(ctx))
        if not await link.count():
            return None
        url = urljoin(page.url, await link.first.get_attribute("href") or "")
        return Listing(url.rstrip("/").rsplit("/", 1)[-1], url)

    async def _listing_page(self, ctx: Context, external_id: str) -> Page | None:
        """The listing's page, or None when the website says it no longer exists."""
        page = await self._page(ctx)
        response = await page.goto(self.recipe.listing_url.format(id=quote(external_id, safe="")))
        if response and response.status in (404, 410):
            return None
        if response and response.status == 429:
            raise TransientError("The website asked us to slow down")
        await self._check_challenge(page)
        # Never press a button on a listing that is not provably this property.
        if not await page.get_by_text(self._code(ctx)).count():
            raise PermanentError("The listing page does not show this property code")
        return page

    async def renew_listing(self, ctx: Context, external_id: str) -> None:
        recipe = self.recipe
        try:
            page = await self._listing_page(ctx, external_id)
            if not page:
                raise PermanentError("The listing no longer exists on the website")
            await page.click(recipe.renew_selector)
            await page.locator(recipe.renewed_selector).wait_for()
        except PlaywrightError as exc:
            # Renewing twice is harmless, so this can simply be tried again.
            raise TransientError("The website did not confirm the renewal") from exc

    async def delete_listing(self, ctx: Context, external_id: str) -> None:
        recipe = self.recipe
        try:
            page = await self._listing_page(ctx, external_id)
            if not page:
                return  # already gone, for instance after an unconfirmed earlier attempt
            await page.click(recipe.delete_selector)
            if recipe.delete_confirm_selector:
                await page.click(recipe.delete_confirm_selector)
            await page.locator(recipe.deleted_selector).wait_for()
        except PlaywrightError as exc:
            raise TransientError("The website did not confirm the removal") from exc
