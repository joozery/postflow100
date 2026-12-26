"""The browser adapter against a small local website (a test double, not a real site)."""

import html
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

import pytest
from bson import ObjectId
from conftest import make_property
from test_engine import campaign, work

from automation.adapters import registry
from automation.adapters.browser_site import BrowserSiteAdapter, FormField, SiteRecipe


class Site:
    listings: list[dict] = []
    captcha = False
    silent_after_submit = False
    logins = 0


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
        elif self.path == "/new" and signed_in:
            self._send(me + "<form method=post action=/new><input name=title><textarea name=body>"
                       "</textarea><input name=price><select name=type><option value=1>a</option>"
                       "<option value=2>b</option></select><button id=send>send</button></form>")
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
        else:
            Site.listings.append({**data, "text": f"{data['title']} {data['body']}"})
            self._send("error page" if Site.silent_after_submit else "<p id=done>done</p>")


@pytest.fixture
def site():
    Site.listings, Site.captcha, Site.silent_after_submit, Site.logins = [], False, False, 0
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
