"""The browser adapter against a small local website (a test double, not a real site)."""

import asyncio
import html
import io
import threading
from dataclasses import replace
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from types import SimpleNamespace
from urllib.parse import parse_qs

import pytest
from bson import ObjectId
from conftest import make_property
from PIL import Image as Picture
from test_engine import campaign, work

from automation.adapters import registry
from automation.adapters.base import (
    Capability,
    Context,
    Image,
    PermanentError,
    TransientError,
    UncertainSubmission,
)
from automation.adapters.browser_site import BrowserSiteAdapter, FormField, SiteRecipe, shrink
from automation.browser.manager import isolated_context
from automation.sites import hometophit, siamadvisor, thaihomelist
from automation.tasks import publish
from automation.tasks.publish import run_job


class Site:
    listings: list[dict] = []
    captcha = False
    silent_after_submit = False
    logins = 0
    ask_sum = False
    category = False
    question = "Delete this?"
    ignore_delete = False


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def _send(self, body: str, cookie: bool = False) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        if cookie:
            self.send_header("Set-Cookie", "s=1; Path=/")
        self.end_headers()
        self.wfile.write(f"<!doctype html><meta charset=utf-8>{body}".encode())

    def do_GET(self):
        signed_in = "s=1" in self.headers.get("Cookie", "")
        me = "<p id=me>me</p>" if signed_in else ""
        if Site.captcha:
            self._send("<div class=g-recaptcha>robot?</div>")
        elif self.path == "/mine" and signed_in:
            links = "".join(
                f"<a class=item href=/ad/{i}>{html.escape(row['text'])}</a>"
                for i, row in enumerate(Site.listings)
            )
            self._send(me + links)
        elif self.path == "/cards" and signed_in:
            self._send(me + "".join(
                f"<div><p><a class=item href=/ad/{i}>{html.escape(row['text'])}</a></p>"
                f"<ul hidden><a class=del href=/drop/{i} "
                f"onclick=\"return confirm('{Site.question}')\">x</a></ul></div>"
                for i, row in enumerate(Site.listings) if not row.get("deleted")))
        elif self.path == "/loose" and signed_in:  # buttons that belong to no card
            self._send(me + "<div>" + "".join(
                f"<a class=item href=/ad/{i}>x</a><a class=del href=/drop/{i}>x</a>"
                for i in range(len(Site.listings))) + "</div>")
        elif self.path.startswith("/drop/") and signed_in:
            if not Site.ignore_delete:
                Site.listings[int(self.path.split("/")[2])]["deleted"] = True
            self._send(me + "ok")
        elif self.path.startswith("/ad/") and signed_in:
            row = Site.listings[int(self.path.split("/")[2])]
            if row.get("deleted"):
                self.send_error(404)
                return
            buttons = "".join(
                f"<form method=post action={self.path}/{a}><button id={i}>{a}</button></form>"
                for a, i in (("renew", "renew"), ("delete", "del"))
            )
            self._send(me + f"<p>{html.escape(row['text'])}</p>{buttons}")
        elif self.path == "/new" and signed_in and Site.category:
            self._send(me + "<a id=cat href=/form>condo</a>")
        elif self.path in ("/new", "/form") and signed_in:
            question = ("<label id=q>2 + 3 = ?</label><input name=answer id=answer>"
                        if Site.ask_sum else "")
            self._send(me + "<form method=post action=/new><input name=title><textarea name=body>"
                       "</textarea><input name=price><select name=type><option value=1>a</option>"
                       "<option value=2>b</option></select>"
                       + question + "<button id=send>send</button></form>")
        else:
            self._send(me or "<form method=post action=/login><input name=u><input name=p "
                       "type=password><button id=in>in</button></form>")

    def do_POST(self):
        raw = self.rfile.read(int(self.headers["Content-Length"])).decode()
        data = {k: v[0] for k, v in parse_qs(raw).items()}
        if self.path == "/login":
            Site.logins += 1
            ok = data.get("p") == "right"
            self._send("<p id=me>me</p>" if ok else "wrong", cookie=ok)
        elif self.path.startswith("/ad/"):
            _, _, index, action = self.path.split("/")
            row = Site.listings[int(index)]
            if action == "renew":
                row["renewed"] = row.get("renewed", 0) + 1
            else:
                row["deleted"] = True
            self._send(f"<p id={action}d>ok</p>")
        elif Site.ask_sum and data.get("answer") != "5":
            self._send("wrong answer")
        else:
            Site.listings.append({**data, "text": f"{data['title']} {data['body']}"})
            self._send("error page" if Site.silent_after_submit else "<p id=done>done</p>")


@pytest.fixture
def site():
    Site.listings, Site.captcha, Site.silent_after_submit, Site.logins = [], False, False, 0
    Site.ask_sum = Site.category = Site.ignore_delete = False
    Site.question = "Delete this?"
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    recipe = SiteRecipe(
        key="testsite", name="Test site", login_url=f"{base}/login",
        username_selector="[name=u]", password_selector="[name=p]", login_submit_selector="#in",
        logged_in_selector="#me", new_listing_url=f"{base}/new",
        fields=(
            FormField("[name=title]", "title"), FormField("[name=body]", "description"),
            FormField("[name=price]", "price"),
            FormField("[name=type]", "propertyType", "select", {"house": "2"}),
        ),
        submit_selector="#send", success_selector="#done", my_listings_url=f"{base}/mine",
        listing_link_selector="a.item", rate_limit_per_minute=100,
        listing_url=f"{base}/ad/{{id}}", renew_selector="#renew", renewed_selector="#renewd",
        delete_selector="#del", deleted_selector="#deleted",
    )
    registry.ADAPTERS["testsite"] = BrowserSiteAdapter(recipe, timeout_ms=4000)
    yield Site
    del registry.ADAPTERS["testsite"]
    server.shutdown()


async def account_for(user, password="right"):
    return await user.call("POST", "/accounts", json={
        "websiteKey": "testsite", "label": password,
        "credentials": {"username": "u", "password": password},
    })


async def test_publishes_through_the_browser_and_reuses_the_session(owner, db, redis, site):
    prop, account = await make_property(owner), await account_for(owner)
    assert account["status"] == "connected"
    stored = await db.website_accounts.find_one({"_id": ObjectId(account["id"])})
    assert stored["sessionState"]["data"]
    job = await work(db, redis, owner, await campaign(owner, prop, account))
    assert job["status"] == "success" and job["publishedUrl"].endswith("/ad/0")
    row = site.listings[0]
    assert (row["price"], row["type"]) == ("1000000", "2") and prop["code"] in row["body"]
    assert site.logins == 1  # the publishing job used the saved cookies


async def test_wrong_password(owner, site):
    account = await account_for(owner, "nope")
    assert account["status"] == "error"


async def test_captcha_pauses_the_job(owner, db, redis, site):
    prop, account = await make_property(owner), await account_for(owner)
    job = await campaign(owner, prop, account)
    site.captcha = True
    assert (await work(db, redis, owner, job))["status"] == "verification_required"
    assert site.listings == []


async def test_missing_confirmation_is_not_submitted_twice(owner, db, redis, site):
    prop, account = await make_property(owner), await account_for(owner)
    job = await campaign(owner, prop, account)
    site.silent_after_submit = True
    assert (await work(db, redis, owner, job))["status"] == "queued"
    assert (await work(db, redis, owner, job))["status"] == "success"
    assert len(site.listings) == 1


async def test_renew_and_delete_on_the_website(owner, db, redis, site):
    prop, account = await make_property(owner), await account_for(owner)
    await work(db, redis, owner, await campaign(owner, prop, account))
    listing = (await owner.call("GET", "/listings"))["items"][0]

    async def act(action):
        created = await owner.call(
            "POST", f"/listings/{listing['id']}/actions", json={"action": action})
        job = (await owner.call("GET", f"/campaigns/{created['id']}"))["jobs"][0]
        return await work(db, redis, owner, job)

    assert (await act("renew"))["status"] == "success"
    assert site.listings[0]["renewed"] == 1
    assert (await act("delete"))["status"] == "success"
    assert site.listings[0]["deleted"]
    assert (await owner.call("GET", "/listings"))["items"] == []


async def delete_from_list(site, external_id="1", **changes):
    """Three listings; removes one by its number from "my listings"."""
    site.listings[:] = [{"text": f"home {n}"} for n in range(3)]
    recipe = registry.ADAPTERS["testsite"].recipe
    adapter = BrowserSiteAdapter(replace(
        recipe, my_listings_url=recipe.my_listings_url.replace("/mine", "/cards"),
        delete_in_list="a.del", delete_dialog="Delete this", **changes), timeout_ms=4000)
    ctx = Context(db=None, organization_id=ObjectId(), account_id=ObjectId(),
                  credentials={"username": "u", "password": "right"}, settings={}, reference="X")
    try:
        await adapter.authenticate(ctx)
        await adapter.delete_listing(ctx, external_id)
    finally:
        await adapter.close(ctx)


def removed(site):
    return [i for i, row in enumerate(site.listings) if row.get("deleted")]


async def test_deletes_only_its_own_card(site):
    await delete_from_list(site)
    assert removed(site) == [1]


async def test_a_listing_that_is_not_in_the_list_is_not_called_deleted(site):
    with pytest.raises(PermanentError, match="not found"):
        await delete_from_list(site, "11")
    assert removed(site) == []


async def test_an_unknown_question_is_declined(site):
    site.question = "Pay 20 credits?"
    with pytest.raises(TransientError, match="Pay 20 credits"):
        await delete_from_list(site)
    assert removed(site) == []


async def test_a_listing_that_stays_is_not_called_deleted(site):
    site.ignore_delete = True
    with pytest.raises(TransientError, match="still on the website"):
        await delete_from_list(site)


async def test_nothing_is_pressed_when_buttons_cannot_be_told_apart(site):
    loose = registry.ADAPTERS["testsite"].recipe.my_listings_url.replace("/mine", "/loose")
    registry.ADAPTERS["testsite"].recipe = replace(
        registry.ADAPTERS["testsite"].recipe, my_listings_url=loose)
    with pytest.raises(PermanentError, match="told apart"):
        await delete_from_list(site)
    assert removed(site) == []


def test_deleting_is_offered_only_once_proven():
    waiting = [a for a in registry.ADAPTERS.values()
               if isinstance(a, BrowserSiteAdapter) and a.recipe.delete_in_list
               and not a.recipe.delete_proven]
    assert all(Capability.DELETE not in a.capabilities for a in waiting)
    proven = replace(waiting[0].recipe, delete_proven=True)
    assert Capability.DELETE in BrowserSiteAdapter(proven).capabilities


def with_question(monkeypatch):
    """The test site asks a sum and shows the form only after picking a category."""
    adapter = registry.ADAPTERS["testsite"]
    monkeypatch.setattr(adapter, "recipe", replace(
        adapter.recipe, before_form=("#cat",),
        answer_image_selector="#q", answer_input_selector="#answer",
    ))


async def test_person_answers_the_captcha(owner, db, redis, site, monkeypatch):
    prop, account = await make_property(owner), await account_for(owner)
    with_question(monkeypatch)
    site.ask_sum = site.category = True
    job = await campaign(owner, prop, account)
    running = asyncio.create_task(run_job(db, redis, ObjectId(job["id"])))
    for _ in range(100):
        waiting = await owner.call("GET", f"/jobs/{job['id']}")
        if waiting.get("challenge"):
            break
        await asyncio.sleep(0.1)
    assert waiting["status"] == "verification_required"
    assert waiting["challenge"]["image"].startswith("data:image/png;base64,")
    assert site.listings == []
    # The job cannot be resumed around the waiting browser.
    await owner.call("POST", f"/jobs/{job['id']}/verify-complete", expect=409)
    await owner.call("POST", f"/jobs/{job['id']}/challenge", json={"answer": "5"})
    await running
    done = await owner.call("GET", f"/jobs/{job['id']}")
    assert done["status"] == "success" and "challenge" not in done
    assert "challengeAnswer" not in done and len(site.listings) == 1


async def test_unanswered_captcha_submits_nothing(owner, db, redis, site, monkeypatch):
    prop, account = await make_property(owner), await account_for(owner)
    with_question(monkeypatch)
    site.ask_sum = site.category = True
    monkeypatch.setattr(publish, "ANSWER_WAIT_SECONDS", 1)
    job = await work(db, redis, owner, await campaign(owner, prop, account))
    assert job["status"] == "verification_required" and "challenge" not in job
    assert site.listings == []
    await owner.call("POST", f"/jobs/{job['id']}/challenge", json={"answer": "5"}, expect=409)


async def test_site_catalog_claims_no_untested_support(owner):
    data = await owner.call("GET", "/websites/catalog")
    assert len(data["items"]) == 105  # 99 in the owner's list (one twice), 3 portals, 3 later
    assert [s["domain"] for s in data["items"] if s["stage"] == "ready"] == [
        "ezymar.com", "besthomecondo.com", "malldd.com", "est2go.com", "sinkaonline.com",
        "sbaset.com", "siamadvisor.com", "hometophit.com", "sawasdmarket.com",
        "teedintong.com", "bkkasset.com", "rakpramool.com", "พร้อมเช่า.com", "mall2hand.com",
        "meekhong.com",
        "ทรัพย์ดีอสังหาระยอง.com", "kaifrees.com", "athomegroup.net", "talad.me",
        "market.onlineoops.com", "board.rakpaktai.com"]


def test_contact_details_reach_the_form_fields():
    recipe = SiteRecipe("k", "n", "", "", "", "", "", "", (), "", "", "", "")
    data = {"code": "A1", "contact": {"name": "Som", "phone": "081", "lineId": "@s"}}
    mapped = BrowserSiteAdapter(recipe).map_property(data, {})
    assert (mapped["contactName"], mapped["contactPhone"], mapped["contactLineId"]) == (
        "Som", "081", "@s")


def test_images_are_shrunk_and_lose_their_camera_data():
    source, exif = io.BytesIO(), Picture.Exif()
    exif[0x010F] = "camera maker"
    Picture.new("RGB", (4000, 2000), "red").save(source, "JPEG", exif=exif)
    with Picture.open(io.BytesIO(shrink(source.getvalue(), 1600))) as out:
        assert out.size == (1600, 800) and not out.getexif()


async def test_trial_recipe_is_never_submitted_twice(owner, db, redis, site, monkeypatch):
    adapter = registry.ADAPTERS["testsite"]
    trial = BrowserSiteAdapter(replace(
        adapter.recipe, trial=True, success_selector="", match_title=True,
        required=("usableArea",)), timeout_ms=4000)
    monkeypatch.setitem(registry.ADAPTERS, "testsite", trial)
    account = await account_for(owner)
    prop = await make_property(owner, usableArea=30)
    # The website stores the listing without our title or code, so it cannot be found again.
    monkeypatch.setattr(trial, "recipe", replace(trial.recipe, fields=(
        FormField("[name=title]", "title", fixed="changed"),
        FormField("[name=body]", "description", fixed="changed"))))
    job = await campaign(owner, prop, account)
    done = await work(db, redis, owner, job, times=3)
    assert done["status"] == "failed" and done["errorCode"] == "SUBMISSION_UNCERTAIN"
    assert len(site.listings) == 1

    # Only a person who has looked at the website can release it.
    assert (await owner.call("GET", f"/jobs/{done['id']}"))["mustCheckByHand"] is True
    released = await owner.call("POST", f"/jobs/{done['id']}/not-published")
    assert released["status"] == "queued" and released["submissionAttempted"] is False
    assert released["mustCheckByHand"] is False
    await work(db, redis, owner, job, times=1)
    assert len(site.listings) == 2


async def test_retry_records_a_listing_that_a_moderator_approved_later(
        owner, db, redis, site, monkeypatch):
    adapter = BrowserSiteAdapter(replace(
        registry.ADAPTERS["testsite"].recipe, success_selector="", match_title=True),
        timeout_ms=4000)
    monkeypatch.setitem(registry.ADAPTERS, "testsite", adapter)
    find = adapter.find_listing

    async def hidden(ctx, key):
        return None

    monkeypatch.setattr(adapter, "find_listing", hidden)
    prop, account = await make_property(owner), await account_for(owner)
    job = await campaign(owner, prop, account)
    done = await work(db, redis, owner, job, times=3)
    assert done["errorCode"] == "SUBMISSION_UNCERTAIN" and len(site.listings) == 1

    monkeypatch.setattr(adapter, "find_listing", find)
    await owner.call("POST", f"/jobs/{done['id']}/retry")
    done = await work(db, redis, owner, job, times=1)
    assert done["status"] == "success" and done["publishedUrl"].endswith("/ad/0")
    assert len(site.listings) == 1  # looked at, never sent again


async def test_trial_recipe_finds_its_listing_by_title(owner, db, redis, site, monkeypatch):
    adapter = registry.ADAPTERS["testsite"]
    monkeypatch.setitem(registry.ADAPTERS, "testsite", BrowserSiteAdapter(replace(
        adapter.recipe, trial=True, success_selector="", match_title=True), timeout_ms=4000))
    prop, account = await make_property(owner), await account_for(owner)
    done = await work(db, redis, owner, await campaign(owner, prop, account))
    assert done["status"] == "success" and done["publishedUrl"].endswith("/ad/0")
    assert len(site.listings) == 1


async def test_a_choice_cleared_by_a_late_reload_is_made_again():
    recipe = SiteRecipe(
        key="late", name="late", login_url="", username_selector="", password_selector="",
        login_submit_selector="", logged_in_selector="", new_listing_url="",
        fields=(FormField("#kind", "propertyType", "pick"),), submit_selector="",
        success_selector="", my_listings_url="", listing_link_selector="")
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        # `active` counts running requests, as jQuery's does; the reload lands after the choice.
        await page.set_content("""<select id=kind><option value=''>-<option value=7>condo</select>
            <script>
            window.jQuery = Object.assign(() => ({trigger() { return this }}), {active: 1})
            kind.addEventListener('change', () => setTimeout(() => {
                if (jQuery.active) { kind.value = ''; jQuery.active = 0 }
            }, 300))
            </script>""")
        await BrowserSiteAdapter(recipe, 5_000).fill_form(page, {"propertyType": "condo"}, [])
        assert await page.input_value("#kind") == "7"


async def test_no_more_photos_than_the_website_accepts(site):
    source = io.BytesIO()
    Picture.new("RGB", (20, 20)).save(source, "JPEG")

    async def load() -> bytes:
        return source.getvalue()

    adapter = registry.ADAPTERS["testsite"]
    photos = [Image(f"{n}.jpg", "image/jpeg", load) for n in range(5)]
    for limit, sent in ((3, 3), (0, 5)):
        limited = BrowserSiteAdapter(replace(adapter.recipe, max_images=limit))
        ctx = Context(None, None, None, {}, {})
        try:
            assert len(await limited.upload_images(ctx, photos)) == sent
        finally:
            await limited.close(ctx)


def test_regional_websites_refuse_other_provinces():
    data = {"description": "x", "address": "1", "subdistrict": "x", "propertyType": "house",
            "listingType": "sale"}
    north = registry.ADAPTERS["ขายบ้านเชียงใหม่.com"]
    assert north.validate_property({**data, "province": "เชียงใหม่"}) == []
    assert north.validate_property({**data, "province": "ชลบุรี"}) == ["UNSUPPORTED_PROVINCE"]


def test_text_is_cut_to_what_the_website_stores():
    title = FormField("#t", "title", max_length=12, remove=r"[!%]")
    assert title.text("บ้าน 50%! สวย") == "บ้าน 50 สวย"
    assert title.text("aaaa bbbb cccc") == "aaaa bbbb"
    assert title.text("a" * 20) == "a" * 12
    assert FormField("#p", "contactPhone", remove=r"\D+").text("095-352-6695") == "0953526695"


async def test_whole_numbers_hidden_boxes_and_slow_uploads():
    recipe = SiteRecipe(
        key="slow", name="slow", login_url="", username_selector="", password_selector="",
        login_submit_selector="", logged_in_selector="", new_listing_url="",
        fields=(FormField("#area", "usableArea"), FormField("#rent", "price", optional=True)),
        submit_selector="", success_selector="", my_listings_url="", listing_link_selector="",
        image_input_selector="#photo")
    done = []

    async def slow_upload(route):
        if route.request.method == "POST":
            await asyncio.sleep(2)
            done.append(True)
        await route.fulfill(body="""<input id=area><input id=rent style="display:none">
            <input id=photo type=file onchange="fetch('/up', {method: 'POST'})">""",
            content_type="text/html")

    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.route("**/*", slow_upload)
        await page.goto("http://slow.test/")
        await BrowserSiteAdapter(recipe, 5_000).fill_form(
            page, {"usableArea": 308.0, "price": "9000"}, [__file__])
        assert done and await page.input_value("#area") == "308"
        assert await page.input_value("#rent") == ""


def bare_recipe(**changes) -> SiteRecipe:
    return replace(SiteRecipe(
        key="bare", name="bare", login_url="", username_selector="", password_selector="",
        login_submit_selector="", logged_in_selector="#in", new_listing_url="http://bare.test/new",
        fields=(), submit_selector="#save", success_selector="",
        my_listings_url="http://bare.test/mine", listing_link_selector="a[href*='/view/']",
        match_title=True, trial=True), **changes)


def test_a_required_price_is_the_one_of_the_listing_type():
    adapter = BrowserSiteAdapter(bare_recipe(required=("price",)))
    assert adapter.validate_property({"listingType": "sale", "salePrice": 5.0}) == []
    assert adapter.validate_property({"listingType": "rent", "rentalPrice": 5.0}) == []
    assert adapter.validate_property({"listingType": "rent", "salePrice": 5.0}) == [
        "MISSING_FIELD:price"]


def test_est2go_links_to_the_public_page():
    listing = registry.ADAPTERS["est2go.com"]._listing(
        "https://est2go.com/dashboard/properties/826e-05/edit")
    assert (listing.external_id, listing.url) == ("826e-05", "https://est2go.com/property/826e-05")


async def test_one_popup_per_photo_with_a_cover_and_html_text(tmp_path):
    photos = [tmp_path / "a.jpg", tmp_path / "b.jpg"]
    for photo in photos:
        photo.write_bytes(b"x")
    sent = []

    async def site(route):
        request = route.request
        if request.method == "POST":
            sent.append(request.url)
            number = request.url.rsplit("/", 1)[-1]
            body = f"""<script>parent.document.querySelector('#h{number}').value = '/files/x.jpg';
                parent.document.querySelector('iframe').remove()</script>"""
        elif "/photo/" in request.url:
            body = """<form method=post enctype=multipart/form-data><input id=file name=f type=file>
                <button id=up>Upload</button></form>"""
        else:
            body = "<textarea id=text></textarea>" + "".join(
                f"""<input type=hidden id=h{n} value=none><a href="/photo/{n}" onclick="
                const f = document.createElement('iframe'); f.src = '/photo/{n}';
                document.body.append(f); return false">photo</a>""" for n in range(3))
        await route.fulfill(body=body, content_type="text/html")

    recipe = bare_recipe(
        fields=(FormField("#text", "description", "html"),),
        image_popup_link="a[href$='/photo/{n}']", image_popup_first=0,
        image_input_selector="#file", image_popup_submit="#up",
        image_uploaded_selector="input[value*='/files/']")
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.route("**/*", site)
        await page.goto("http://bare.test/new")
        await BrowserSiteAdapter(recipe, 5_000).fill_form(
            page, {"description": "a < b\nc"}, [str(p) for p in photos])
        assert [url.rsplit("/", 1)[-1] for url in sent] == ["0", "1", "2"]
        assert await page.input_value("#text") == "a &lt; b<br>\nc"


async def test_photos_that_upload_after_save_are_waited_for():
    """The form goes out seconds after the click; leaving earlier would lose the listing."""
    saved = []

    async def site(route):
        request = route.request
        if request.url.endswith("/upload"):
            await asyncio.sleep(4)
        elif request.method == "POST":
            saved.append(request.url)
        body = "<i id=in></i>"
        if request.url.endswith("/mine") and saved:
            body += "<p><a href='/view/7'>Nice house</a></p>"
        if request.url.endswith("/new"):
            body += """<form method=post action="/save"></form><button id=save onclick="
                fetch('/upload', {method: 'POST'}).then(() =>
                    setTimeout(() => document.forms[0].submit(), 600))">Save</button>"""
        await route.fulfill(body=body, content_type="text/html")

    adapter = BrowserSiteAdapter(bare_recipe(id_pattern=r"/view/(\d+)"), 8_000)
    async with isolated_context(None, 8_000) as context:
        page = await context.new_page()
        await page.route("**/*", site)
        ctx = SimpleNamespace(scratch={"page": page}, reference="A1", session_state=None,
                              credentials={})
        listing = await adapter.create_listing(ctx, {"title": "Nice house"}, [], "key")
    assert saved and listing.external_id == "7"


async def test_bootstrap_menu_and_boxes_a_value_does_not_need():
    recipe = bare_recipe(fields=(
        FormField("#kind", "propertyType", "menu", {"house": "บ้าน"}),
        FormField("#zone", "province", values={"ชลบุรี": ""}),
    ))
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.set_content("""<div class=dropdown><input type=hidden id=kind>
            <a class=dropdown-item data-val=1>บ้าน</a><a class=dropdown-item data-val=2>คอนโด</a>
            </div><input id=zone>
            <script>document.querySelectorAll('a').forEach(a =>
                a.onclick = () => { kind.value = a.dataset.val })</script>""")
        adapter = BrowserSiteAdapter(recipe, 5_000)
        await adapter.fill_form(page, {"propertyType": "house", "province": "ชลบุรี"}, [])
        assert await page.input_value("#kind") == "1" and await page.input_value("#zone") == ""
        with pytest.raises(PermanentError):
            await adapter.fill_form(page, {"propertyType": "land"}, [])


async def test_photos_left_in_a_draft_are_removed_first(tmp_path):
    photo = tmp_path / "a.jpg"
    photo.write_bytes(b"x")
    recipe = bare_recipe(image_input_selector="#file", image_remove_selector=".old",
                         image_uploaded_selector=".old")
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.set_content("""<div id=all><button class=old>x</button><button class=old>x
            </button></div><input type=file id=file><script>
            document.querySelectorAll('.old').forEach(b =>
                b.onclick = () => setTimeout(() => b.remove(), 200))
            file.onchange = () => all.insertAdjacentHTML('beforeend', '<b class=old>new</b>')
            </script>""")
        await BrowserSiteAdapter(recipe, 5_000).fill_form(page, {}, [str(photo)])
        assert await page.locator("#all").inner_text() == "new"


async def test_a_box_that_shrinks_when_left_does_not_move_the_button_away():
    recipe = bare_recipe(fields=(FormField("#text", "description"),))
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.set_content("""<textarea id=text style="height: 50px"
            onfocus="this.style.height = '400px'" onblur="this.style.height = '50px'"></textarea>
            <p><button id=save onclick="this.dataset.sent = 1">Save</button>""")
        await BrowserSiteAdapter(recipe, 5_000).fill_form(page, {"description": "x"}, [])
        await page.click("#save")
        assert await page.get_attribute("#save", "data-sent") == "1"


async def test_a_refusal_keeps_what_the_website_said():
    async def site(route):
        path = route.request.url.removeprefix("http://bare.test")
        pages = {"/mine": "<i id=in></i>", "/save": "This text has a forbidden word",
                 "/new": """<form action=/save method=post onsubmit="alert('Check the title')">
                     <button id=save>Save</button></form>"""}
        await route.fulfill(body=pages[path], content_type="text/html")

    adapter = BrowserSiteAdapter(bare_recipe(), 5_000)
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.route("**/*", site)
        ctx = SimpleNamespace(scratch={"page": page}, reference="A1", credentials={})
        with pytest.raises(UncertainSubmission) as refused:
            await adapter.create_listing(ctx, {"title": "x"}, [], "key")
    assert "HTTP 200, /save, Check the title, This text has a forbidden word" in str(refused.value)


async def submit_form(form: str, sent: list[str], after: str = "", **changes):
    async def site(route):
        if route.request.method == "POST":
            sent.append(route.request.post_data or "")
        path = route.request.url.removeprefix("http://bare.test")
        pages = {"/mine": "<i id=in></i>", "/new": form, "/save": after}
        await route.fulfill(body=pages[path], content_type="text/html")

    adapter = BrowserSiteAdapter(bare_recipe(**changes), 5_000)
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.route("**/*", site)
        ctx = SimpleNamespace(scratch={"page": page}, reference="A1", credentials={})
        await adapter.create_listing(ctx, {"title": "x", "usableArea": 66.43}, [], "key")


async def test_a_form_the_browser_holds_back_was_certainly_not_sent():
    form = ("<form action=/save method=post{}><input name=area type=number>"
            "<button id=save>Save</button></form>")
    area = FormField("[name=area]", "usableArea")
    sent: list[str] = []
    with pytest.raises(PermanentError, match="not sent.*area: "):
        await submit_form(form.format(""), sent, fields=(area,))
    assert not sent
    with pytest.raises(UncertainSubmission):  # it did go out, so nothing is certain
        await submit_form(form.format(" novalidate"), sent, fields=(area,))
    with pytest.raises(UncertainSubmission):
        await submit_form(form.format(""), sent, fields=(replace(area, decimals=0),))
    assert sent == ["area=66.43", "area=66"]


async def test_a_button_the_website_switched_off_says_why():
    form = "<p class=why>Controlled goods</p><form><button id=save disabled>Save</button></form>"
    with pytest.raises(PermanentError, match="nothing was sent: Controlled goods$"):
        await submit_form(form, [], blocked_selector=".why")
    with pytest.raises(PermanentError, match="nothing was sent$"):
        await submit_form(form, [])


async def test_a_form_sent_back_with_a_complaint_was_refused():
    form = "<form action=/save method=post><button id=save>Save</button></form>"
    complaint = "<p class=wrong>Choose the floors</p><p class=wrong hidden>Old</p>"
    with pytest.raises(PermanentError, match="did not accept the form: Choose the floors$"):
        await submit_form(form, [], complaint, refused_selector=".wrong")
    with pytest.raises(UncertainSubmission):
        await submit_form(form, [], "Thank you", refused_selector=".wrong")


def test_a_board_without_a_price_box_gets_the_price_in_its_text():
    data = {"code": "A1", "listingType": "sale", "salePrice": 8_000_000.0, "description": "Nice"}
    board = BrowserSiteAdapter(bare_recipe(fields=(FormField("#t", "description"),)))
    assert board.map_property(data, {})["description"] == (
        "Nice\n\nราคา: 8,000,000 บาท\n\nรหัสทรัพย์: A1")
    rent = {**data, "listingType": "rent", "rentalPrice": 9000.0}
    assert "ค่าเช่า: 9,000 บาท/เดือน" in board.map_property(rent, {})["description"]
    told = {**data, "description": "Only 8,000,000 baht"}
    assert "ราคา:" not in board.map_property(told, {})["description"]
    boxed = BrowserSiteAdapter(bare_recipe(fields=(FormField("#p", "price"),)))
    assert "ราคา:" not in boxed.map_property(data, {})["description"]


async def test_too_few_photos_send_nothing():
    adapter = BrowserSiteAdapter(bare_recipe(min_images=2))
    ctx = Context(None, None, None, {}, {})
    with pytest.raises(PermanentError, match="at least 2 photos"):
        await adapter.create_listing(ctx, {"title": "x"}, ["one.jpg"], "key")
    assert not ctx.scratch  # no browser was even opened


async def test_listings_behind_an_account_link_with_a_public_address():
    pages = {
        "/mine": "<i id=in></i><a class=own href='/list/62'>mine</a>",
        "/list/62": "<i id=in></i><p><a href='/view/?id=7'>Nice house</a></p>",
    }

    async def site(route):
        path = route.request.url.removeprefix("http://bare.test")
        await route.fulfill(body=pages[path], content_type="text/html")

    adapter = BrowserSiteAdapter(bare_recipe(
        my_listings_link=".own", id_pattern=r"id=(\d+)",
        public_url="http://bare.test/items/{id}.html"), 5_000)
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.route("**/*", site)
        ctx = SimpleNamespace(scratch={"page": page, "title": "Nice house"}, reference="A1")
        listing = await adapter.find_listing(ctx, "key")
    assert listing and listing.url == "http://bare.test/items/7.html"


@pytest.mark.parametrize(("code", "found"), [("A1", None), ("A1-2", "7"), ("A1-22", None)])
async def test_a_copy_is_not_taken_for_the_first_property(code, found):
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.route("**/*", lambda route: route.fulfill(
            body="<a id=in>me</a><p><a href=/view/7>H</a> code A1-2</p><p><a href=/view/8>B</a>",
            content_type="text/html"))
        ctx = SimpleNamespace(scratch={"page": page, "title": "Other"}, reference=code)
        listing = await BrowserSiteAdapter(bare_recipe(), 5_000).find_listing(ctx, "key")
    assert (listing and listing.external_id) == found


def test_photos_are_made_small_enough_for_the_website():
    source = io.BytesIO()
    Picture.effect_noise((1200, 900), 90).save(source, "JPEG", quality=95)
    assert len(shrink(source.getvalue(), 1000)) > 80_000
    assert len(shrink(source.getvalue(), 1000, 80_000)) <= 80_000


def test_new_websites_say_what_they_do_not_accept():
    data = {"description": "x", "title": "t", "propertyType": "house", "listingType": "sale",
            "province": "ชลบุรี", "district": "บางละมุง", "contact": {"phone": "1", "name": "n"}}
    def problems(key: str) -> list[str]:
        return registry.ADAPTERS[key].validate_property(data)
    assert problems("athomegroup.net") == ["UNSUPPORTED_LISTING_TYPE"]  # rentals only
    assert problems("prakardteedin.com") == ["UNSUPPORTED_PROPERTY_TYPE"]  # land only
    assert problems("talad.me") == ["MISSING_FIELD:postalCode"]
    data["listingType"] = "rent"
    assert problems("athomegroup.net") == problems("ezymar.com") == []
    data["listingType"] = None
    assert problems("athomegroup.net") == ["MISSING_FIELD:listingType"]
    data["listingType"] = "sale"
    assert problems("sbaset.com") == problems("thaihomelist.com") == []


def test_places_and_titles_follow_the_website_rules():
    assert thaihomelist.Area().get("กรุงเทพมหานคร|เขตบางแค") == "Bang Khae / เขตบางแค"
    assert thaihomelist.Area().get("ชลบุรี|บางละมุง") == "Chon Buri / ชลบุรี"
    assert hometophit.Zone().get("กรุงเทพมหานคร|บางแค") == "10160"
    assert hometophit.Zone().get("ชลบุรี|บางละมุง") == ""
    title = siamadvisor.RECIPE.fields[0]
    assert title.text("** ขายบ้าน 8,000,000 โทร 095-352-6695 Line ID: @abc") == (
        "ขายบ้าน 8,000,000 โทร")


async def serve(page, pages: dict[str, str]) -> None:
    async def site(route):
        path = route.request.url.removeprefix("http://bare.test")
        await route.fulfill(body=pages.get(path, ""), content_type="text/html")

    await page.route("**/*", site)


async def test_a_dependent_list_is_loaded_once():
    recipe = bare_recipe(fields=(FormField("#a", "province", "pick"),))
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.set_content("""<select id=a onchange="loads++"><option><option>x</select>
            <script>var loads = 0, extra = 0
            window.jQuery = box => ({trigger: name => name === 'change' && box.onchange()})
            </script>""")
        await BrowserSiteAdapter(recipe, 5_000).fill_form(page, {"province": "x"}, [])
        assert await page.evaluate("loads") == 1


async def test_photos_sent_one_at_a_time(tmp_path):
    photos = []
    for name in ("a.jpg", "b.jpg"):
        (tmp_path / name).write_bytes(b"x")
        photos.append(str(tmp_path / name))
    recipe = bare_recipe(image_each_input="#f{n}", image_each_button="#b{n}",
                         image_each_done="#p{n}:not([value=''])", image_each_pause_ms=1200)
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.set_content("".join(
            f"<input type=file id=f{n}><button id=b{n} onclick=\"setTimeout(() => "
            f"{{p{n}.value = f{n}.files[0].name; p{n}.dataset.at = Date.now()}}, 100)\">up</button>"
            f"<input type=hidden id=p{n} value=''>" for n in (1, 2)))
        await BrowserSiteAdapter(recipe, 5_000).fill_form(page, {}, photos)
        assert [await page.input_value(f"#p{n}") for n in (1, 2)] == ["a.jpg", "b.jpg"]
        assert await page.evaluate("p2.dataset.at - p1.dataset.at") >= 1200


async def test_a_public_list_only_counts_when_our_code_is_on_the_page():
    pages = {
        "/mine": "<a href='/view/1'>Nice house</a><a href='/view/2'>Nice house, new</a>",
        "/view/1": "somebody else's, code A10", "/view/2": "code: A1",
    }
    adapter = BrowserSiteAdapter(bare_recipe(
        open_access=True, confirm_code=True, listing_link_selector="a",
        id_pattern=r"view/(\d+)"), 5_000)
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await serve(page, pages)
        ctx = SimpleNamespace(scratch={"page": page, "title": "Nice house"}, reference="A1")
        found = await adapter.find_listing(ctx, "key")
        assert found and found.external_id == "2"
        pages["/view/2"] = "gone"
        assert await adapter.find_listing(ctx, "key") is None


async def submit_with_question(question: str, code_on_page: str, sent: list[str]):
    pages = {"/view/77": f"code {code_on_page}", "/new": f"""<form action=/save
        onsubmit="return confirm('{question}')"><input type=hidden name=now value=77>
        <input id=pw name=pw><button id=save>Save</button></form>"""}
    adapter = BrowserSiteAdapter(bare_recipe(
        new_listing_url="http://bare.test/new", submit_selector="#save",
        fields=(FormField("#pw", "accountPassword"),), confirm_submit="post it",
        listing_id_selector="[name=now]", public_url="http://bare.test/view/{id}"), 5_000)
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await serve(page, pages)
        page.on("request", lambda r: sent.append(r.url) if "/save" in r.url else None)
        ctx = SimpleNamespace(scratch={"page": page}, reference="A1", session_state=None,
                              credentials={"username": "u", "password": "own-code"})
        listing = await adapter.create_listing(ctx, {"title": "x"}, [], "key")
    return listing


async def test_the_form_gives_the_new_listing_its_number():
    sent: list[str] = []
    listing = await submit_with_question("Really post it?", "A1", sent)
    assert sent == ["http://bare.test/save?now=77&pw=own-code"]
    assert listing.external_id == "77" and listing.url == "http://bare.test/view/77"
    with pytest.raises(UncertainSubmission):
        await submit_with_question("Really post it?", "B2", [])


async def test_an_unexpected_question_is_declined():
    sent: list[str] = []
    with pytest.raises(UncertainSubmission):
        await submit_with_question("Pay 100 baht?", "B2", sent)
    assert not sent


async def test_websites_without_membership_have_nothing_to_sign_in_to():
    adapter = BrowserSiteAdapter(bare_recipe(
        open_access=True, login_url="http://bare.test/new", logged_in_selector="#form"), 5_000)
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        pages = {"/new": "<form id=form></form>"}
        await serve(page, pages)
        ctx = SimpleNamespace(scratch={"page": page}, session_state=None)
        await adapter.authenticate(ctx)
        pages["/new"] = "error"
        with pytest.raises(TransientError):
            await adapter.authenticate(ctx)


def test_sites_for_everybody_to_write_never_claim_nothing_was_posted():
    for key in ("sinkaonline.com", "board.rakpaktai.com", "10property.com", "market2easy.com",
                "taladx.com", "teedin2.com"):
        adapter = registry.ADAPTERS[key]
        assert Capability.CREATE in adapter.capabilities
        assert Capability.VERIFY not in adapter.capabilities


async def test_the_page_after_submitting_gives_the_number_and_takes_the_photos(tmp_path):
    photo = tmp_path / "a.jpg"
    photo.write_bytes(b"x")
    pages = {
        "/new": "<form action=/photos/type/3/id/77><button id=save>Next</button></form>",
        "/photos/type/3/id/77?": """<div id=zone>Photos</div><input type=file multiple class=box
            onchange="for (const f of this.files) fetch('/store', {method: 'POST', body: f})">
            <input type=file class=box onchange="document.title = 'title deed'">""",
    }
    adapter = BrowserSiteAdapter(bare_recipe(
        match_title=False, listing_row_selector="", success_selector="#zone",
        created_pattern=r"/type/(?P<type>\d+)/id/(?P<id>\d+)",
        public_url="http://bare.test/{type}/{id}", photos_input_selector="input.box >> nth=0",
        photos_sent_to="/store"), 5_000)
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await serve(page, pages)
        ctx = SimpleNamespace(scratch={"page": page}, reference="A1", credentials={})
        listing = await adapter.create_listing(ctx, {"title": "x"}, [str(photo)] * 2, "key")
        assert listing.external_id == "77" and listing.url == "http://bare.test/3/77"
        assert await page.title() == ""

        async def refuse(route):
            await route.fulfill(status=500)

        await page.route("**/store", refuse)
        with pytest.raises(UncertainSubmission, match="only 0 of 2 photos"):
            await adapter.create_listing(ctx, {"title": "x"}, [str(photo)] * 2, "key")
        # Sent back to the form: nothing proves that a listing exists.
        pages["/new"] = "<div id=zone>Photos</div><button id=save>Next</button>"
        with pytest.raises(UncertainSubmission):
            await adapter.create_listing(ctx, {"title": "x"}, [], "key")


def test_onlineoops_takes_every_kind_of_property():
    adapter = registry.ADAPTERS["market.onlineoops.com"]
    for kind in ("house", "condominium", "townhouse", "land", "commercial", "apartment",
                 "office", "warehouse"):
        assert adapter.validate_property({
            "propertyType": kind, "description": "x", "contact": {"phone": "1"}}) == []


def test_sinkaonline_chooses_the_last_level_for_every_kind_of_property():
    adapter = registry.ADAPTERS["sinkaonline.com"]
    group, kind = adapter.recipe.fields[1:3]
    assert set(group.values) == set(kind.values) and len(kind.values) == 8
    assert (group.values["house"], kind.values["house"]) == ("61", "348")
    assert (group.values["land"], kind.values["land"]) == ("62", "358")


async def test_a_slow_submission_is_not_cut_off():
    async with isolated_context(None, 1_000) as context:
        page = await context.new_page()
        listed = False

        async def serve(route):
            nonlocal listed
            if route.request.method == "POST":  # longer than the time limit of a click
                await asyncio.sleep(2)
                listed = True
            body = "<a id=in>me</a><form method=post action=/save><button id=save>Save</button>"
            if route.request.url.endswith("/mine") and listed:
                body += "<p><a href=/view/7>Nice house</a></p>"
            await route.fulfill(body=body, content_type="text/html")

        await page.route("**/*", serve)
        ctx = SimpleNamespace(scratch={"page": page}, reference="A1", credentials={})
        listing = await BrowserSiteAdapter(bare_recipe(), 1_000).create_listing(
            ctx, {"title": "Nice house"}, [], "key")
        assert listing.external_id == "7"


@pytest.mark.parametrize("script", [
    "$.fn.code = function (v) { shown.innerHTML = v }",
    "$.fn.summernote = function (_, v) { shown.innerHTML = v }",
])
async def test_summernote_takes_the_description(script):
    recipe = bare_recipe(fields=(FormField("#text", "description", "summernote"),))
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.set_content(f"""<textarea id=text hidden></textarea><div id=shown></div><script>
            var $ = jQuery = function (s) {{ return Object.assign(Object.create($.fn),
                {{ val: v => {{ document.querySelector(s).value = v }} }}) }}
            $.fn = {{}}; {script}</script>""")
        await BrowserSiteAdapter(recipe, 5_000).fill_form(page, {"description": "<b>\n2"}, [])
        assert await page.inner_text("#shown") == "<b>\n2"
        assert await page.input_value("#text") == "&lt;b&gt;<br>2"


async def test_a_description_is_pasted_and_checked():
    recipe = bare_recipe(fields=(FormField("#text", "description", "ckeditor5"),))
    async with isolated_context(None, 5_000) as context:
        page = await context.new_page()
        await page.set_content("""<div id=text contenteditable></div><script>
            text.onpaste = e => { e.preventDefault()
                text.innerText = e.clipboardData.getData('text/plain').slice(0, window.most) }
            </script>""")
        adapter = BrowserSiteAdapter(recipe, 5_000)
        await adapter.fill_form(page, {"description": "**a**\n- b"}, [])
        assert await page.inner_text("#text") == "**a**\n- b"
        await page.evaluate("() => { window.most = 3 }")
        with pytest.raises(PermanentError):
            await adapter.fill_form(page, {"description": "**a**\n- b"}, [])


def test_for_sale_and_rent_uses_the_kind_the_website_takes():
    data = {"listingType": "sale_rent", "salePrice": 2_000_000.0, "rentalPrice": 9_000.0,
            "propertyType": "condominium", "description": "x"}
    both = registry.ADAPTERS["hyresidence.com"].map_property(data, {})
    assert (both["listingType"], both["price"]) == ("sale", 2_000_000)
    assert "ขาย 2,000,000 บาท หรือ ให้เช่า 9,000 บาท/เดือน" in both["description"]
    rent_only = BrowserSiteAdapter(bare_recipe(
        fields=(FormField("#a", "listingType", values={"rent": "1"}),)))
    assert rent_only.map_property(data, {})["price"] == 9_000
    assert not rent_only.validate_property(data)
    # Nobody has checked which websites take a lease transfer, so it is refused, not guessed.
    lease = {**data, "listingType": "lease_transfer"}
    assert "UNSUPPORTED_LISTING_TYPE" in rent_only.validate_property(lease)


def test_bangkok_is_sent_by_its_full_name():
    adapter = registry.ADAPTERS["hyresidence.com"]
    mapped = adapter.map_property({"province": "กรุงเทพฯ", "district": "คลองเตย"}, {})
    assert mapped["province"] == "กรุงเทพมหานคร"
    assert mapped["location"] == "คลองเตย กรุงเทพมหานคร"
    assert adapter.map_property({"province": "ตราด"}, {})["province"] == "ตราด"


def test_details_without_a_box_are_added_to_the_text():
    data = {"code": "A1", "title": "Nice", "description": "มีสระว่ายน้ำ อาคาร 2",
            "projectName": "The Esse", "building": "B", "facilities": ["สระว่ายน้ำ", "ลิฟต์"],
            "nearbyLocations": [{"name": "BTS", "distanceKm": 0.5}, {"name": "ตลาด"}]}
    adapter = BrowserSiteAdapter(bare_recipe(fields=(FormField("#d", "description"),)))
    assert adapter.map_property(data, {})["description"] == (
        "มีสระว่ายน้ำ อาคาร 2\n\nโครงการ: The Esse\nอาคาร: B\nสิ่งอำนวยความสะดวก: ลิฟต์\n"
        "สถานที่ใกล้เคียง: BTS (0.5 กม.), ตลาด\n\nรหัสทรัพย์: A1")
    plain = adapter.map_property({"code": "A1", "description": "x"}, {})
    assert plain["description"] == "x\n\nรหัสทรัพย์: A1"


def test_a_short_text_box_keeps_the_code():
    adapter = BrowserSiteAdapter(bare_recipe(
        fields=(FormField("#d", "description", max_length=60),)))
    data = {"code": "A1", "projectName": "The Esse", "description": "word " * 30}
    text = adapter.map_property(data, {})["description"]
    assert len(text) <= 60 and text.endswith("word\n\nรหัสทรัพย์: A1") and "Esse" not in text


async def test_a_warning_over_the_button_means_nothing_was_sent():
    pages = {"/mine": "<i id=in></i>", "/new": """<button id=save
        onclick="fetch('/save')">Save</button><div style="position: fixed; inset: 0">
        At most 8 photos</div>"""}
    adapter = BrowserSiteAdapter(bare_recipe(), 2_000)
    async with isolated_context(None, 2_000) as context:
        page = await context.new_page()
        await serve(page, pages)
        ctx = SimpleNamespace(scratch={"page": page}, reference="A1", session_state=None,
                              credentials={})
        with pytest.raises(TransientError, match="did not look as expected"):
            await adapter.create_listing(ctx, {"title": "x"}, [], "key")
