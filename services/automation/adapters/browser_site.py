"""Generic adapter for websites without an API: a real browser fills in their forms.

One website = one `SiteRecipe` (URLs and selectors). Creating and verifying always
work; renew and delete exist only when the recipe has their selectors.

CAPTCHA / OTP are detected and handed to a person, never solved or bypassed. A typed
CAPTCHA or question is shown to the account owner, who types the answer; the browser waits.
"""

import asyncio
import contextlib
import html
import io
import re
import tempfile
from dataclasses import dataclass, field, replace
from functools import partial
from pathlib import Path
from urllib.parse import quote, urljoin, urlsplit

from PIL import Image as Picture
from PIL import ImageOps
from playwright.async_api import Dialog, Page, Request, Response
from playwright.async_api import Error as PlaywrightError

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
from automation.adapters.login_site import LoginSiteAdapter
from automation.browser.manager import isolated_context

CHALLENGES = (
    "iframe[src*='recaptcha/api2/bframe'], .g-recaptcha:not([data-size=invisible]), "
    "iframe[src*='hcaptcha.com'], iframe[src*='challenges.cloudflare.com'], "
    "input[autocomplete='one-time-code']"
)


def shrink(data: bytes, max_side: int, max_bytes: int = 0) -> bytes:
    """Upright, at most `max_side` pixels, JPEG, and without the camera's GPS data."""
    with Picture.open(io.BytesIO(data)) as source:
        image = ImageOps.exif_transpose(source).convert("RGBA")
    image.thumbnail((max_side, max_side))
    flat = Picture.new("RGB", image.size, "white")
    flat.paste(image, mask=image)
    while True:
        out = io.BytesIO()
        flat.save(out, "JPEG", quality=85)
        if not max_bytes or out.tell() <= max_bytes or max(flat.size) < 200:
            return out.getvalue()
        flat.thumbnail((flat.width * 9 // 10, flat.height * 9 // 10))


# People write Bangkok in several ways; websites list only the full name.
BANGKOK = {"กรุงเทพ", "กรุงเทพฯ", "กทม", "กทม.", "Bangkok"}


def full_province(name: str | None) -> str | None:
    return "กรุงเทพมหานคร" if name and name.strip() in BANGKOK else name


def extra_details(data: dict) -> str:
    """Project, facilities and nearby places, without what the text already mentions."""
    def squeeze(text: str) -> str:
        return "".join(text.split()).lower()

    said = squeeze(f"{data.get('title') or ''} {data.get('description') or ''}")

    def new(name: str | None) -> bool:
        return bool(name and name.strip()) and squeeze(name or "") not in said

    project, building = data.get("projectName"), data.get("building")
    facilities = [f.strip() for f in data.get("facilities") or [] if new(f)]
    nearby = [f"{p['name'].strip()} ({p['distanceKm']:g} กม.)" if p.get("distanceKm")
              else p["name"].strip()
              for p in data.get("nearbyLocations") or [] if new(p.get("name"))]
    return "\n".join(line for line in (
        f"โครงการ: {project}" if new(project) else "",
        # "A" alone would be found in almost any text.
        f"อาคาร: {building}" if building and new(f"อาคาร{building}") else "",
        f"สิ่งอำนวยความสะดวก: {', '.join(facilities)}" if facilities else "",
        f"สถานที่ใกล้เคียง: {', '.join(nearby)}" if nearby else "",
    ) if line)


# The same matching as `_pick`, for waiting until the wanted option has arrived.
MATCHES = """(selector, wanted) => {
    const bare = t => t.trim().replace(/^(เขต|อำเภอ|แขวง|ตำบล)\\s*/, '')
    return [...(document.querySelector(selector)?.options || [])]
        .filter(o => o.value === wanted || bare(o.text) === bare(wanted))
}"""


@dataclass(frozen=True)
class FormField:
    selector: str
    source: str  # key of the mapped payload
    # fill | select | pick | menu | check | click | wait | ckeditor | ckeditor5 | tinymce |
    # nicedit | summernote | html
    kind: str = "fill"
    values: dict[str, str] = field(default_factory=dict)  # our value -> website's value
    fixed: str = ""  # always this value, whatever the property says
    template: str = ""  # builds the value from several keys, e.g. "{province}-{district}"
    optional: bool = False  # left out when the form does not show it for this kind of property
    max_length: int = 0
    remove: str = ""  # characters the website refuses, as a regular expression
    decimals: int | None = None  # number boxes that refuse finer values, e.g. 0: whole numbers

    def text(self, value: str) -> str:
        if self.remove:
            value = " ".join(re.sub(self.remove, "", value).split())
        if not self.max_length or len(value) <= self.max_length:
            return value
        # Stop at a space when one is near the end, so that no word is cut in half.
        short = value[:self.max_length + 1]
        space = max(short.rfind(" "), short.rfind("\n"))
        return short[:space if space > self.max_length * 0.6 else self.max_length].rstrip()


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
    login_open_selector: str = ""  # opens the sign-in box, when it is a pop-up
    image_input_selector: str = ""  # one box that takes every image
    image_inputs: tuple[str, ...] = ()  # or one box per image
    # Or a pop-up per image: the link that opens number {n}, and the button inside. The pop-up's
    # own file box is `image_input_selector`. Photos start at 1; `first` 0 adds a cover.
    image_popup_link: str = ""
    image_popup_submit: str = ""
    image_popup_first: int = 1
    max_image_side: int = 1600
    max_image_bytes: int = 0  # 0: no known limit. Photos are made smaller until they fit.
    # For sites that upload each photo as soon as it is chosen: appears once per stored photo.
    image_uploaded_selector: str = ""
    # Removes one leftover photo from a draft the website kept after an unfinished attempt.
    image_remove_selector: str = ""
    # When "my listings" is a table that shows the code outside the link: one row per listing.
    listing_row_selector: str = ""
    listings_page_url: str = ""  # further pages, e.g. "https://site/mine/page/{page}/"
    hide_selector: str = ""  # cookie banners and the like that cover the buttons
    # Renew and delete happen on the listing's own page, e.g. "https://site/ad/{id}".
    listing_url: str = ""
    renew_selector: str = ""
    renewed_selector: str = ""  # shown once the renewal is accepted
    delete_selector: str = ""
    delete_confirm_selector: str = ""  # a second button, when the site asks "are you sure?"
    deleted_selector: str = ""
    # Or from "my listings": the button inside the listing's own card. `delete_dialog` is part of
    # the browser's own "are you sure?" question; any other question is declined.
    delete_in_list: str = ""
    delete_dialog: str = ""
    # Offered to people only after one real listing was removed this way.
    delete_proven: bool = False
    challenge_selector: str = CHALLENGES
    # A CAPTCHA picture or "what is 2 + 3" label, and the box its answer goes into.
    answer_image_selector: str = ""
    answer_input_selector: str = ""
    # Clicked in order before the listing form appears (category, province, "next").
    before_form: tuple[str, ...] = ()
    rate_limit_per_minute: int = 2
    # Not yet proven by a real submission: offered as a trial, and never sent a second time.
    trial: bool = False
    allow_site_description: bool = False
    custom_fields: tuple[FieldSpec, ...] = ()  # asked for each listing, for this site only
    uses_credits: bool = False  # every listing costs the account something: never pre-selected
    required: tuple[str, ...] = ()  # property fields this website insists on
    # "My listings" shows our title, not the code: find the card that carries it.
    match_title: bool = False
    # Websites that take photos only after the listing exists: "...?id={id}" and its file box.
    photos_url: str = ""
    photos_input_selector: str = ""
    min_images: int = 0
    max_images: int = 0  # 0: no known limit. Some forms refuse to submit above theirs.
    id_pattern: str = ""  # picks the listing number out of its address
    # When "my listings" only links to the edit page: "https://site/items/{id}.html".
    public_url: str = ""
    # When the address of "my listings" differs per account: the link to it, on that page.
    my_listings_link: str = ""
    # Photos sent one at a time before submitting; {n} counts from 1. `image_each_done` appears
    # once photo {n} is stored, `image_each_button` is only for boxes that need a click.
    image_each_input: str = ""
    image_each_button: str = ""
    image_each_done: str = ""
    # Some websites name photos by the second, so a quick next photo replaces the one before.
    image_each_pause_ms: int = 0
    # Posting without membership: there is nothing to sign in to.
    open_access: bool = False
    # "My listings" is a list everybody writes to: a title match only counts when the listing's
    # own page shows our code.
    confirm_code: bool = False
    # A hidden box in the form that already holds the new listing's number. The listing is then
    # looked up at `public_url` instead of in a list.
    listing_id_selector: str = ""
    # The website's own "are you sure?" when submitting. Any other question is declined.
    confirm_submit: str = ""
    # The page after submitting has the new listing's number in its address, and takes the photos
    # (in `photos_input_selector`). The named groups of this expression fill in `public_url`.
    # `photos_sent_to` is part of the address that stores them, one accepted request per photo.
    created_pattern: str = ""
    photos_sent_to: str = ""
    # Shown when the website sends the form back because something in it is missing or wrong.
    refused_selector: str = ""
    # Its warning while it keeps the submit button switched off.
    blocked_selector: str = ""
    # Listings appear only after the website's own staff approved them, sometimes hours later.
    moderated: bool = False
    pause_ms: int = 0  # some forums ignore a post sent within seconds of opening the form


# The smallest block around each listing link that holds no other listing.
CARD = """([selector, title, code]) => {
    // The whole code only: A1 is not A1-2.
    const whole = code && new RegExp(
        '(?<![\\\\w-])' + code.replace(/[^\\w-]/g, '\\\\$&') + '(?![\\\\w-])')
    const links = [...document.querySelectorAll(selector)]
    const count = el => new Set([...el.querySelectorAll(selector)].map(a => a.href)).size
    for (const link of links) {
        let card = link
        while (card.parentElement && card.parentElement !== document.body
               && count(card.parentElement) === 1) card = card.parentElement
        const text = card.textContent.replace(/\\s+/g, ' ')
        if ((title && text.includes(title)) || (whole && whole.test(text))) return link.href
    }
    return null
}"""


# Finds the listing by its address and marks its delete button. Climbs from the link to the nearest
# box that has a button, and gives up if that box also holds another listing or two buttons.
MARK_DELETE = """([selector, href, button]) => {
    document.querySelectorAll('[data-p100-delete]')
        .forEach(e => e.removeAttribute('data-p100-delete'))
    for (const link of document.querySelectorAll(selector)) {
        if (link.href !== href) continue
        let card = link
        while (card && card !== document.body && !card.querySelector(button))
            card = card.parentElement
        if (!card || card === document.body) continue
        const others = [...card.querySelectorAll(selector)].some(a => a.href !== href)
        const buttons = card.querySelectorAll(button)
        if (others || buttons.length !== 1) return false
        buttons[0].setAttribute('data-p100-delete', '')
        return true
    }
    return false
}"""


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
        self.is_trial = recipe.trial
        self.custom_fields = list(recipe.custom_fields)
        if recipe.allow_site_description:
            self.custom_fields += [
                FieldSpec("siteDescription", "ข้อความเฉพาะเว็บนี้ (เว้นว่างเพื่อใช้ข้อความเดิม)",
                          required=False)
            ]
        if recipe.open_access:
            self.credential_fields = [
                FieldSpec("username", "E-mail"),
                FieldSpec("password", "Password for editing the listings", "password"),
            ]
        self.capabilities = frozenset({
            Capability.VALIDATE_ACCOUNT, Capability.VALIDATE_PROPERTY, Capability.CREATE,
            Capability.GET_URL,
            # Without VERIFY the engine never submits again after an unconfirmed attempt. A title
            # match cannot be repeated later, so it never proves that nothing was posted.
            *([] if recipe.trial or recipe.match_title or recipe.confirm_code
              or recipe.listing_id_selector else [Capability.VERIFY]),
            *([Capability.UPLOAD_IMAGES]
              if recipe.image_input_selector or recipe.image_inputs or recipe.image_each_input
              or recipe.created_pattern else []),
            *([Capability.RENEW] if recipe.listing_url and recipe.renew_selector
              and recipe.renewed_selector else []),
            *([Capability.DELETE] if (recipe.listing_url and recipe.delete_selector
              and recipe.deleted_selector) or (recipe.delete_in_list and recipe.delete_proven)
              else []),
        })

    def validate_property(self, data: dict) -> list[str]:
        data = self._for_this_site(data)
        # The property has a sale and a rental price; which one counts depends on the listing.
        values = {**data, **self._contact(data), "price": self._price(data)}
        problems = [f"MISSING_FIELD:{name}" for name in self.recipe.required
                    if values.get(name) in (None, "")]
        for form in self.recipe.fields:
            if (form.source == "propertyType" and form.values
                    and data.get("propertyType") not in form.values):
                problems.append("UNSUPPORTED_PROPERTY_TYPE")
            if (form.source == "province" and form.values
                    and data.get("province") not in form.values):
                problems.append("UNSUPPORTED_PROVINCE")
            if (form.source == "listingType" and form.values
                    and data.get("listingType") not in form.values):
                problems.append("UNSUPPORTED_LISTING_TYPE" if data.get("listingType")
                                else "MISSING_FIELD:listingType")
        return problems

    def _for_this_site(self, data: dict) -> dict:
        data = {**data, "province": full_province(data.get("province"))}
        if data.get("listingType") == "sale_rent":
            # Websites take one kind per listing: for sale where possible, with both prices told.
            values = next((f.values for f in self.recipe.fields
                           if f.source == "listingType" and f.values), {"sale": ""})
            if "sale_rent" not in values:
                data["listingType"] = "sale" if "sale" in values else "rent"
            prices = [f"{label} {data[key]:,.0f} บาท{unit}" for label, key, unit in
                      (("ขาย", "salePrice", ""), ("ให้เช่า", "rentalPrice", "/เดือน"))
                      if data.get(key)]
            data["description"] = f"{data.get('description') or ''}\n\n{' หรือ '.join(prices)}"
        return data

    @staticmethod
    def _price(data: dict) -> int | str:
        price = data.get("rentalPrice" if data.get("listingType") == "rent" else "salePrice")
        return int(price) if price else ""

    @staticmethod
    def _contact(data: dict) -> dict:
        contact = data.get("contact") or {}
        return {f"contact{key[0].upper()}{key[1:]}": value for key, value in contact.items()}

    def map_property(self, data: dict, custom: dict[str, str]) -> dict:
        if self.recipe.allow_site_description:
            text = custom.get("siteDescription", "").strip()
            if text:
                data = {**data, "description": text}
            custom = {k: v for k, v in custom.items() if k != "siteDescription"}
        data = self._for_this_site(data)
        description = self._description(data)
        flat = self._contact(data)
        location = " ".join(str(data.get(k) or "") for k in
                            ("address", "subdistrict", "district", "province"))
        return {**data, **flat, "location": " ".join(location.split()),
                "price": self._price(data),
                "description": description, **custom}

    def _description(self, data: dict) -> str:
        """The text, the details websites have no box for, and the code to find it again."""
        text = data.get("description") or ""
        code = f"\n\nรหัสทรัพย์: {data.get('code', '')}"
        extra = extra_details(data)
        price = self._price(data)
        if price and not any(f.source in ("price", "salePrice", "rentalPrice")
                             for f in self.recipe.fields) and f"{price:,}" not in text:
            # Boards have no box for the price, so readers would never see it.
            label, unit = (("ค่าเช่า", " บาท/เดือน") if data.get("listingType") == "rent"
                           else ("ราคา", " บาท"))
            extra = f"{label}: {price:,}{unit}" + (f"\n{extra}" if extra else "")
        body = f"{text}\n\n{extra}" if extra else text
        box = next((f for f in self.recipe.fields if f.source == "description"), None)
        if box and box.max_length and len(body + code) > box.max_length:
            # The details go first, then the end of the text; never the code.
            body = replace(box, max_length=box.max_length - len(code), remove="").text(text)
        return body + code

    @staticmethod
    def _code(ctx: Context) -> re.Pattern[str]:
        """Whole-code match, so AB-1 does not match AB-10."""
        return re.compile(rf"(?<![\w-]){re.escape(ctx.reference)}(?![\w-])")

    async def _goto(self, page: Page, url: str) -> None:
        response = await page.goto(url)
        if response and response.status == 429:
            raise TransientError("The website asked us to slow down")
        if self.recipe.hide_selector:
            await page.add_style_tag(
                content=f"{self.recipe.hide_selector} {{ display: none !important }}")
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
            if recipe.open_access:
                await self._goto(page, recipe.login_url)
                if not await page.locator(recipe.logged_in_selector).count():
                    raise TransientError("The website did not show its listing form")
                return
            # Without selectors of its own, a site uses the generic sign-in form.
            if not recipe.username_selector:
                await self._generic_sign_in(page, ctx)
                return
            await self._goto(page, recipe.login_url)
            if not await page.locator(recipe.logged_in_selector).count():
                if recipe.login_open_selector:
                    await page.locator(recipe.login_open_selector).first.click()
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

    async def _generic_sign_in(self, page: Page, ctx: Context) -> None:
        recipe = self.recipe
        await self._goto(page, recipe.my_listings_url)
        if not await page.locator(recipe.logged_in_selector).count():
            generic = LoginSiteAdapter(recipe.key, recipe.login_url)
            if not await generic._sign_in(page, ctx.credentials):
                raise PermanentError("Sign-in failed. Check the username and password")
        ctx.session_state = dict(await page.context.storage_state())

    async def validate_account(self, ctx: Context) -> None:
        await self.authenticate(ctx)

    async def upload_images(self, ctx: Context, images: list[Image]) -> list[str]:
        """Stage files on disk; the website receives them with the form."""
        directory = tempfile.TemporaryDirectory(prefix="post100-")
        ctx.scratch["directory"] = directory
        paths = []
        for index, image in enumerate(images[:self.recipe.max_images or None]):
            path = Path(directory.name) / f"{index:02d}.jpg"
            data = await asyncio.to_thread(shrink, await image.load(), self.recipe.max_image_side,
                                           self.recipe.max_image_bytes)
            path.write_bytes(data)
            paths.append(str(path))
        return paths

    async def fill_form(self, page: Page, payload: dict, images: list[str]) -> None:
        """Everything up to, but not including, the submit button."""
        recipe = self.recipe
        for selector in recipe.before_form:
            await page.click(selector)
        # A new page resets, or ignores, what is chosen before its own scripts have started.
        await page.wait_for_load_state("domcontentloaded")
        picked: list[tuple[str, str, str]] = []
        for form in recipe.fields:
            raw = payload.get(form.source) or ""
            if form.decimals is not None and isinstance(raw, float):
                raw = round(raw, form.decimals)
            if isinstance(raw, float) and raw.is_integer():
                raw = int(raw)  # "308.0" becomes 3080 in boxes that drop the point
            value = form.fixed or str(raw)
            if not value:
                continue
            if form.template:
                value = form.template.format_map({
                    k: int(v) if isinstance(v, float) and v.is_integer() else v
                    for k, v in payload.items()})
            value = form.text(form.values.get(value, value))
            if not value:
                continue  # this website has no such box for this value
            if form.optional and not await page.locator(form.selector).locator(
                    "visible=true").count():
                continue
            if form.kind == "select":
                await page.select_option(form.selector, value)
            elif form.kind == "pick":
                picked.append((form.selector, value,
                               await self._pick(page, form.selector, value)))
            elif form.kind == "menu":
                await self._menu(page, form.selector, value)
            elif form.kind == "tinymce":  # `selector` is the textarea id
                name = form.selector.lstrip("#")
                # Version 3 has `get` only on the older name, which later versions keep too.
                await page.wait_for_function("n => window.tinyMCE?.get(n)?.initialized", arg=name)
                await page.evaluate(
                    "([n, v]) => { const e = tinyMCE.get(n); e.setContent(v); e.save() }",
                    [name, html.escape(value).replace("\n", "<br>")])
            elif form.kind == "html":  # a plain box whose text the website shows as HTML
                await page.fill(form.selector, html.escape(value).replace("\n", "<br>\n"))
            elif form.kind == "click":  # e.g. "next page"; give it a `fixed` value so it runs
                await page.click(form.selector.replace("{value}", value))
            elif form.kind == "wait":  # until something loaded by an earlier click is there
                await page.locator(form.selector).first.wait_for(state="attached")
            elif form.kind == "nicedit":  # a rich text box; `selector` is the id of its box
                await page.evaluate(
                    "([n, v]) => nicEditors.findEditor(n).setContent(v)",
                    [form.selector.lstrip("#"), html.escape(value).replace("\n", "<br>")])
            elif form.kind == "summernote":  # `selector` is the textarea it replaces
                # Older versions have `code` as a function of its own.
                await page.evaluate("""([s, v]) => {
                    const box = jQuery(s)
                    if (box.code) box.code(v); else box.summernote('code', v)
                    box.val(v)
                }""", [form.selector, html.escape(value).replace("\n", "<br>")])
            elif form.kind == "ckeditor5":  # `selector` is the box people type in
                await self._paste(page, form.selector, value)
            elif form.kind == "check":
                await page.check(form.selector.replace("{value}", value))
            elif form.kind == "ckeditor":  # a rich text box; `selector` is the textarea id
                name = form.selector.lstrip("#")
                await page.wait_for_function(
                    "n => window.CKEDITOR?.instances[n]?.status === 'ready'", arg=name)
                await page.evaluate(
                    "([n, v]) => window.CKEDITOR.instances[n].setData(v)",
                    [name, html.escape(value).replace("\n", "<br>")])
            else:
                await page.fill(form.selector, value)
        if recipe.image_remove_selector:
            leftovers = page.locator(recipe.image_remove_selector)
            while count := await leftovers.count():
                await leftovers.first.click()
                await leftovers.nth(count - 1).wait_for(state="detached")
        if recipe.image_popup_link:
            await self._popup_photos(page, images)
        elif images and (recipe.image_input_selector or recipe.image_inputs):
            async with self._uploads_finished(page):
                if recipe.image_input_selector:
                    await page.set_input_files(recipe.image_input_selector, images)
                for selector, path in zip(recipe.image_inputs, images, strict=False):
                    await page.set_input_files(selector, path)
        if recipe.image_each_input:
            await self._photos_one_by_one(page, images)
        if images and recipe.image_uploaded_selector:
            # Submitting before every upload has finished would publish with photos missing.
            await page.wait_for_function(
                "([s, n]) => document.querySelectorAll(s).length >= n",
                arg=[recipe.image_uploaded_selector, len(images)], timeout=180_000)
        await self._keep_picks(page, picked)
        # A text box that shrinks when left would move the button away under the mouse.
        await page.evaluate("() => document.activeElement?.blur()")

    @staticmethod
    async def _paste(page: Page, selector: str, value: str) -> None:
        """The editor itself is out of reach, and typing would turn "- " or "**" into markup."""
        box = page.locator(selector).first
        await box.wait_for()
        await box.focus()
        await box.evaluate("""(box, text) => {
            const data = new DataTransfer()
            data.setData('text/plain', text)
            box.dispatchEvent(new ClipboardEvent('paste',
                {clipboardData: data, bubbles: true, cancelable: true}))
        }""", value)
        await page.wait_for_timeout(300)
        if "".join((await box.inner_text()).split()) != "".join(value.split()):
            raise PermanentError("The website's text box did not take the description")

    @staticmethod
    async def _menu(page: Page, selector: str, value: str) -> None:
        """A Bootstrap menu that fills a hidden box: `selector` is that box."""
        chosen = await page.eval_on_selector(selector, """(box, wanted) => {
            const items = [...box.closest('.dropdown').querySelectorAll('.dropdown-item')]
                .filter(i => i.dataset.val === wanted || i.textContent.trim() === wanted)
            if (items.length !== 1) return false
            items[0].click()
            return box.value === items[0].dataset.val
        }""", value)
        if not chosen:
            raise PermanentError(f"The website has no single choice called {value!r}")

    async def _photos_one_by_one(self, page: Page, images: list[str]) -> None:
        recipe = self.recipe
        for number, path in enumerate(images, 1):
            if number > 1:
                await page.wait_for_timeout(recipe.image_each_pause_ms)
            await page.set_input_files(recipe.image_each_input.format(n=number), path)
            if recipe.image_each_button:
                await page.click(recipe.image_each_button.format(n=number))
            await page.locator(recipe.image_each_done.format(n=number)).wait_for(
                state="attached", timeout=60_000)

    async def _popup_photos(self, page: Page, images: list[str]) -> None:
        recipe = self.recipe
        numbered = list(enumerate(images, 1))
        if images and recipe.image_popup_first == 0:
            numbered.insert(0, (0, images[0]))
        for done, (number, path) in enumerate(numbered, 1):
            await page.click(recipe.image_popup_link.format(n=number))
            popup = page.frame_locator(f"iframe[src$='/{number}']")
            await popup.locator(recipe.image_input_selector).set_input_files(path)
            await popup.locator(recipe.image_popup_submit).click()
            await page.wait_for_function(
                "([s, n]) => document.querySelectorAll(s).length >= n",
                arg=[recipe.image_uploaded_selector, done], timeout=60_000)

    @staticmethod
    @contextlib.asynccontextmanager
    async def _uploads_finished(page: Page, quiet: float = 1.5, limit: float = 180):
        """Some websites upload as soon as a file is chosen: wait until those requests end."""
        running: set[Request] = set()

        def started(request: Request) -> None:
            if request.method != "GET" and request.resource_type in ("xhr", "fetch", "document"):
                running.add(request)

        page.on("request", started)
        page.on("requestfinished", running.discard)
        page.on("requestfailed", running.discard)
        try:
            yield
            clock = asyncio.get_running_loop().time
            end, calm_since = clock() + limit, clock()
            while clock() - calm_since < quiet:
                if clock() > end:
                    raise TransientError("The photos took too long to upload")
                await asyncio.sleep(0.1)
                if running:
                    calm_since = clock()
        finally:
            page.remove_listener("request", started)
            page.remove_listener("requestfinished", running.discard)
            page.remove_listener("requestfailed", running.discard)

    async def _keep_picks(self, page: Page, picked: list[tuple[str, str, str]]) -> None:
        """A dependent list can load twice, and the second load clears what was chosen."""
        for _ in range(3):
            with contextlib.suppress(PlaywrightError):
                await page.wait_for_function("() => !window.jQuery?.active", timeout=10_000)
            lost = [(selector, value) for selector, value, chosen in picked
                    if await page.input_value(selector) != chosen]
            if not lost:
                return
            for selector, value in lost:
                await self._pick(page, selector, value)
        raise TransientError("The website keeps clearing a chosen option")

    @staticmethod
    async def _pick(page: Page, selector: str, value: str) -> str:
        """Returns the value of the chosen option."""
        """A styled drop-down hides the real one, so choose on it directly by value or text."""
        # Lists of districts are often loaded after the province is chosen.
        with contextlib.suppress(PlaywrightError):
            await page.wait_for_function(f"a => ({MATCHES})(...a).length",
                                         arg=[selector, value], timeout=10_000)
        chosen = await page.eval_on_selector(selector, """(box, wanted) => {
            const bare = t => t.trim().replace(/^(เขต|อำเภอ|แขวง|ตำบล)\\s*/, '')
            const all = [...box.options]
            let found = all.filter(o => o.value === wanted)
            if (!found.length) found = all.filter(o => bare(o.text) === bare(wanted))
            // None, or one name for two different places. A place listed twice is fine.
            if (new Set(found.map(o => o.value)).size !== 1) return null
            const option = found[0]
            box.value = option.value
            box.dispatchEvent(new Event('change', {bubbles: true}))
            // jQuery would run an `onchange` attribute again, and load dependent lists twice.
            if (!box.onchange) window.jQuery?.(box).trigger('change')
            window.jQuery?.(box).selectpicker?.('refresh')
            window.jQuery?.(box).trigger('depdrop:change')  // dependent lists on some sites
            return option.value
        }""", value)
        if chosen is None:
            # Guessing a district would list the property in the wrong place.
            raise PermanentError(f"The website has no single choice called {value!r}")
        return chosen

    async def already_listed(
        self, ctx: Context, payload: dict, idempotency_key: str
    ) -> Listing | None:
        recipe = self.recipe
        title = str(payload.get("title") or "")
        for form in recipe.fields:  # look for the title as this website stores it
            if form.source == "title":
                title = form.text(title)
        ctx.scratch["title"] = " ".join(title.split())
        if recipe.listing_row_selector or recipe.match_title or recipe.confirm_code:
            return await self.find_listing(ctx, idempotency_key)
        return None

    async def create_listing(
        self, ctx: Context, payload: dict, images: list[str], idempotency_key: str
    ) -> Listing:
        recipe = self.recipe
        if len(images) < recipe.min_images:
            raise PermanentError(f"This website needs at least {recipe.min_images} photos")
        try:
            # Listed by hand or by an earlier attempt: record it instead of posting it twice.
            if existing := await self.already_listed(ctx, payload, idempotency_key):
                return existing
            page = await self._page(ctx)
            await self._goto(page, recipe.new_listing_url)
            # Some websites ask for a password or e-mail address per listing.
            account = {"accountUsername": ctx.credentials.get("username", ""),
                       "accountPassword": ctx.credentials.get("password", "")}
            await self.fill_form(page, {**payload, **account}, images)
            if recipe.listing_id_selector:
                ctx.scratch["listing_id"] = await page.input_value(recipe.listing_id_selector)
            await self._check_challenge(page)
            await self._answer_challenge(page, ctx)
            # A missing button means nothing was sent, so find it before "submitting".
            await page.locator(recipe.submit_selector).wait_for()
            await page.wait_for_timeout(recipe.pause_ms)
            # The same checks as a real click: a warning on top of the button stops here.
            await page.click(recipe.submit_selector, trial=True)
        except PlaywrightError as exc:
            if off := await self._button_off(ctx):
                raise PermanentError(off) from exc
            raise TransientError("The listing form did not look as expected") from exc
        alerts: list[str] = []
        if recipe.confirm_submit:
            page.on("dialog", self._answer_dialog)
        else:
            page.on("dialog", partial(self._note_dialog, alerts))
        answers: list[int] = []

        def answered(response: Response) -> None:
            if response.request.method == "POST" and response.request.is_navigation_request() \
                    and response.frame == page.main_frame:
                answers.append(response.status)

        sent: list[str] = []

        def sending(request: Request) -> None:
            if request.resource_type in ("xhr", "fetch", "document") and (
                    request.method != "GET" or request.is_navigation_request()) \
                    and "/cdn-cgi/" not in request.url:  # Cloudflare's own page statistics
                sent.append(request.url)

        page.on("response", answered)
        page.on("request", sending)
        said = refusal = ""
        # From the click on, a failure no longer means "not submitted".
        try:
            if recipe.success_selector:
                await page.click(recipe.submit_selector)
                await page.locator(recipe.success_selector).wait_for()
            else:  # not known yet: let the request finish, then look in "my listings"
                # Some websites start uploading the photos only now, and post the form last.
                # Many photos in one form take longer than a click may, so only they are waited for:
                # giving up in the middle would cut the submission off.
                async with self._uploads_finished(page):
                    await page.click(recipe.submit_selector, no_wait_after=True)
                await page.wait_for_timeout(3000)
                # Maps and advertisements can keep a page busy for ever.
                with contextlib.suppress(PlaywrightError):
                    await page.wait_for_load_state("networkidle")
            said = await self._website_said(page, answers, alerts)
            refusal = await self._refusal(page, bool(sent))
            if recipe.created_pattern:
                found = await self._created(page, images)
            else:
                found = await self.find_listing(ctx, idempotency_key)
            if found and images and recipe.photos_url:
                await self._add_photos(page, found, images)
        except PlaywrightError as exc:
            raise UncertainSubmission(f"No confirmation after submitting{said}") from exc
        except TransientError as exc:
            raise UncertainSubmission(str(exc)) from exc
        except VerificationRequired as exc:
            raise UncertainSubmission("Verification appeared after submitting") from exc
        if not found and refusal:
            raise PermanentError(refusal)
        if not found:
            raise UncertainSubmission(f"Submitted, but not yet visible in my listings{said}")
        return found

    async def _button_off(self, ctx: Context) -> str:
        """Some websites check the text while it is typed and switch their button off."""
        with contextlib.suppress(PlaywrightError):
            page = await self._page(ctx)
            button = page.locator(self.recipe.submit_selector)
            if await button.count() == 1 and await button.is_disabled():
                said = ""
                if self.recipe.blocked_selector:
                    said = " / ".join(await page.locator(self.recipe.blocked_selector).locator(
                        "visible=true").all_inner_texts())
                return ("The website switched its submit button off, nothing was sent"
                        + (f": {' '.join(said.split())[:250]}" if said else ""))
        return ""

    async def _refusal(self, page: Page, sent: bool) -> str:
        """Why the form was certainly not accepted, or nothing when that is not certain."""
        if self.recipe.refused_selector:
            said = await page.eval_on_selector_all(self.recipe.refused_selector, """all => [
                ...new Set(all.filter(e => e.offsetParent).map(e => e.innerText.trim())
                .filter(Boolean))].join(' / ').slice(0, 200)""")
            if said:
                return f"The website did not accept the form: {said}"
        if sent:
            return ""
        # The browser itself holds a form back while one of its boxes has a value it refuses.
        said = await page.evaluate("""selector => {
            let button = null
            try { button = document.querySelector(selector) } catch { }  // not plain CSS
            const forms = button ? [button.form] : [...document.forms]
            return forms.filter(f => f && !f.noValidate).flatMap(f => [...f.elements])
                .filter(e => e.offsetParent && e.willValidate && !e.validity.valid)
                .map(e => `${e.name || e.id || e.placeholder}: ${e.validationMessage}`)
                .slice(0, 3).join(' / ')
        }""", self.recipe.submit_selector)
        return f"The form was not sent, a box has a value it refuses: {said}" if said else ""

    @staticmethod
    async def _website_said(page: Page, answers: list[int], alerts: list[str]) -> str:
        """The website's own message after submitting, so a refusal can be understood later."""
        text = ""
        with contextlib.suppress(PlaywrightError):
            text = await page.evaluate("""() => [...new Set([...document.querySelectorAll(
                '[role=alert], [role=dialog], .alert, .error, .invalid-feedback, .help-block, ' +
                '.swal2-popup, .has-error, .message, .notice')]
                .filter(e => e.offsetParent || e.classList.contains('swal2-popup'))
                .map(e => e.innerText.replace(/\\s+/g, ' ').trim()).filter(Boolean))]
                .join(' / ').slice(0, 300)""")
            if not text and len(plain := " ".join((await page.inner_text("body")).split())) < 200:
                text = plain  # a bare page with one sentence
        status = f"HTTP {answers[-1]}" if answers else ""
        details = ", ".join(part for part in
                            (status, urlsplit(page.url).path, *alerts[:3], text) if part)
        return f" ({details})"

    async def _created(self, page: Page, images: list[str]) -> Listing | None:
        recipe = self.recipe
        match = re.search(recipe.created_pattern, page.url)
        if not match:
            return None
        if images:
            stored: list[str] = []

            def answered(response: Response) -> None:
                if (response.ok and response.request.method == "POST"
                        and recipe.photos_sent_to in response.url):
                    stored.append(response.url)

            page.on("response", answered)
            try:
                async with self._uploads_finished(page):
                    await page.set_input_files(recipe.photos_input_selector, images)
            finally:
                page.remove_listener("response", answered)
            if len(stored) < len(images):
                raise TransientError(f"The listing was created, but the website stored only "
                                     f"{len(stored)} of {len(images)} photos")
        return Listing(match["id"], recipe.public_url.format(**match.groupdict()))

    @staticmethod
    async def _note_dialog(alerts: list[str], dialog: Dialog) -> None:
        alerts.append(dialog.message[:200])
        await dialog.dismiss()

    async def _answer_dialog(self, dialog: Dialog) -> None:
        if dialog.type == "confirm" and self.recipe.confirm_submit in dialog.message:
            await dialog.accept()
        else:
            await dialog.dismiss()

    async def _add_photos(self, page: Page, listing: Listing, images: list[str]) -> None:
        await self._goto(page, self.recipe.photos_url.format(id=listing.external_id))
        for path in images:  # one at a time: these boxes upload as soon as a file is chosen
            await page.set_input_files(self.recipe.photos_input_selector, path)
            await page.wait_for_timeout(1500)
            await page.wait_for_load_state("networkidle")

    async def find_listing(self, ctx: Context, idempotency_key: str) -> Listing | None:
        """Newest listings come first; older pages are read when the recipe can reach them."""
        recipe = self.recipe
        page = await self._page(ctx)
        if recipe.listing_id_selector:
            number = ctx.scratch.get("listing_id")
            url = recipe.public_url.format(id=number)
            return Listing(number, url) if number and await self._shows_code(page, ctx, url) \
                else None
        urls = [recipe.my_listings_url]
        if recipe.listings_page_url:
            urls += [recipe.listings_page_url.format(page=n) for n in range(2, 11)]
        for url in urls:
            await self._goto(page, url)
            if not recipe.open_access and not await page.locator(
                    recipe.logged_in_selector).count():
                raise TransientError("Signed out while verifying")
            if recipe.my_listings_link:
                link = page.locator(recipe.my_listings_link).first
                await self._goto(page, urljoin(page.url, await link.get_attribute("href") or ""))
            if recipe.confirm_code:
                title = ctx.scratch.get("title")
                found = await page.eval_on_selector_all(
                    recipe.listing_link_selector, """(links, title) => [...new Set(links
                        .filter(a => a.textContent.replace(/\\s+/g, ' ').includes(title))
                        .map(a => a.href))].slice(0, 5)""", title) if title else []
                for href in found:
                    if await self._shows_code(page, ctx, href):
                        return self._listing(href)
                continue
            if recipe.match_title:
                await page.wait_for_load_state("networkidle")
                if href := await page.evaluate(
                        CARD, [recipe.listing_link_selector, ctx.scratch.get("title"),
                               ctx.reference]):
                    return self._listing(href)
                continue
            if recipe.listing_row_selector:
                rows = page.locator(recipe.listing_row_selector)
                if not await rows.count():
                    break  # past the last page
                link = rows.filter(has_text=self._code(ctx)).locator(recipe.listing_link_selector)
            else:
                link = page.locator(recipe.listing_link_selector).filter(has_text=self._code(ctx))
            if await link.count():
                return self._listing(
                    urljoin(page.url, await link.first.get_attribute("href") or ""))
        return None

    async def _shows_code(self, page: Page, ctx: Context, url: str) -> bool:
        await self._goto(page, url)
        return bool(self._code(ctx).search(await page.locator("body").inner_text()))

    def _listing(self, url: str) -> Listing:
        if self.recipe.id_pattern and (match := re.search(self.recipe.id_pattern, url)):
            named = {"id": match[1], **match.groupdict()}
            return Listing(named["id"], self.recipe.public_url.format(**named)
                           if self.recipe.public_url else url)
        parts = url.rstrip("/").split("/")
        return Listing(parts[-2] if parts[-1] == "edit" else parts[-1], url)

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

    async def _find_in_list(self, page: Page, external_id: str) -> str | None:
        """The address of our listing on "my listings", which stays open on the right page."""
        recipe = self.recipe
        urls = [recipe.my_listings_url]
        if recipe.listings_page_url:
            urls += [recipe.listings_page_url.format(page=n) for n in range(2, 11)]
        for url in urls:
            await self._goto(page, url)
            await page.wait_for_load_state("networkidle")
            if not await page.locator(recipe.logged_in_selector).count():
                raise TransientError("Signed out while looking for the listing")
            links = await page.eval_on_selector_all(
                recipe.listing_link_selector, "links => [...new Set(links.map(a => a.href))]")
            for href in links:
                if self._listing(href).external_id == external_id:
                    return href
            if not links:
                break  # past the last page
        return None

    async def _delete_in_list(self, ctx: Context, external_id: str) -> None:
        recipe = self.recipe
        page = await self._page(ctx)
        href = await self._find_in_list(page, external_id)
        if not href:
            # Never a success: the list may be cut short, and the listing still public.
            raise PermanentError("The listing was not found in my listings on the website")
        if not await page.evaluate(
                MARK_DELETE, [recipe.listing_link_selector, href, recipe.delete_in_list]):
            raise PermanentError("The delete button of this listing could not be told apart")
        asked: list[str] = []

        async def answer(dialog: Dialog) -> None:
            asked.append(dialog.message[:200])
            if dialog.type == "confirm" and recipe.delete_dialog \
                    and recipe.delete_dialog in dialog.message:
                await dialog.accept()
            else:
                await dialog.dismiss()

        page.on("dialog", answer)
        try:
            # Some buttons sit in a closed menu, where a mouse click cannot reach them.
            await page.locator("[data-p100-delete]").dispatch_event("click")
            if recipe.delete_confirm_selector:
                await page.click(recipe.delete_confirm_selector)
            await page.wait_for_timeout(1500)  # lets the request leave before the page changes
            await page.wait_for_load_state("networkidle")
            # What the website says does not count, only that the listing is gone.
            if await self._find_in_list(page, external_id):
                raise TransientError("The listing is still on the website"
                                     + (f". It asked: {asked[0]}" if asked else ""))
        finally:
            page.remove_listener("dialog", answer)

    async def delete_listing(self, ctx: Context, external_id: str) -> None:
        recipe = self.recipe
        if recipe.delete_in_list:
            try:
                return await self._delete_in_list(ctx, external_id)
            except PlaywrightError as exc:
                raise TransientError("The website did not confirm the removal") from exc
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
