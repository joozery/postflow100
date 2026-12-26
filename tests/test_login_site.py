"""Sign-in-only websites, against a small local website (a test double, not a real site)."""

import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

import pytest
from conftest import make_property

from automation.adapters import registry
from automation.adapters.base import Context, PermanentError, TransientError
from automation.adapters.login_site import LoginSiteAdapter

POSTS: list[str] = []
FORM = ("<form method=post action={action}><input name=u><input type=password name=p>"
        "<button type=button>show</button><button type=submit>sign in</button></form>")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def _send(self, body: str) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(f"<!doctype html><meta charset=utf-8>{body}".encode())

    def do_GET(self):
        if self.path == "/elsewhere":
            self._send(FORM.format(action="https://collector.invalid/take"))
        elif self.path == "/register":
            self._send("<form><input name=u><input type=password><input type=password></form>")
        else:
            self._send(FORM.format(action="/login"))

    def do_POST(self):
        data = parse_qs(self.rfile.read(int(self.headers["Content-Length"])).decode())
        POSTS.append(self.path)
        good = data.get("p") == ["right"]
        self._send("<a href=/logout>sign out</a>" if good else FORM.format(action="/login"))


@pytest.fixture(scope="module")
def base():
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_port}"
    server.shutdown()


async def sign_in(base: str, path: str, password: str) -> None:
    adapter = LoginSiteAdapter("127.0.0.1", base + path)
    ctx = Context(None, None, None, {"username": "me", "password": password}, {})
    try:
        await adapter.authenticate(ctx)
    finally:
        await adapter.close(ctx)


async def test_right_password_signs_in_and_wrong_one_does_not(base):
    await sign_in(base, "/", "right")
    with pytest.raises(PermanentError):
        await sign_in(base, "/", "wrong")


async def test_password_is_never_sent_to_another_domain_or_a_sign_up_form(base):
    POSTS.clear()
    with pytest.raises(PermanentError, match="another domain"):
        await sign_in(base, "/elsewhere", "right")
    with pytest.raises(TransientError):
        await sign_in(base, "/register", "right")
    assert not POSTS


async def test_sign_in_only_website_cannot_be_published_to(owner, base, monkeypatch):
    monkeypatch.setitem(registry.ADAPTERS, "127.0.0.1", LoginSiteAdapter("127.0.0.1", base + "/"))
    account = await owner.call("POST", "/accounts", json={
        "websiteKey": "127.0.0.1", "label": "local", "settings": {},
        "credentials": {"username": "me", "password": "right"},
    })
    assert account["status"] == "connected"
    prop = await make_property(owner)
    preview = await owner.call("POST", "/campaigns/preview", json={
        "propertyIds": [prop["id"]], "accountIds": [account["id"]], "custom": {},
    })
    assert "CANNOT_PUBLISH" in preview["items"][0]["problems"]
