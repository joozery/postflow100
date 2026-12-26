"""Integration tests against real MongoDB and Redis (scripts/local-services.sh start).

They use the `post100_test` database and Redis DB 15, and drop both before running.
"""

import base64
import io
import os
import tempfile
import uuid
from datetime import timedelta

os.environ.update(
    ENVIRONMENT="test",
    S3_PUBLIC_URL="",
    # Always local: the tests drop their database, so they must never follow .env elsewhere.
    MONGODB_URL="mongodb://127.0.0.1:27017",
    MONGODB_DB="post100_test",
    REDIS_URL="redis://127.0.0.1:6379/15",
    API_TOKEN_SECRET="t" * 40,
    INTERNAL_API_SECRET="i" * 40,
    CREDENTIALS_ENCRYPTION_KEY=base64.b64encode(b"k" * 32).decode(),
    STORAGE_DRIVER="local",
    LOCAL_STORAGE_DIR=tempfile.mkdtemp(prefix="post100-test-"),
    PUBLIC_API_URL="http://test",
    DEMO_STEP_DELAY_SECONDS="0",
    # Tests must never spend real slip-check credits.
    SLIP2GO_API_URL="",
    SLIP2GO_SECRET_KEY="",
    JOB_RETRY_BASE_SECONDS="0",
)

import httpx  # noqa: E402
import pytest  # noqa: E402
from PIL import Image  # noqa: E402
from redis.asyncio import Redis  # noqa: E402

from app.database.mongo import create_client, database, now  # noqa: E402
from app.main import app, prepare_database  # noqa: E402
from app.security.tokens import create_access_token  # noqa: E402
from app.services import queue  # noqa: E402

INTERNAL = {"X-Internal-Secret": "i" * 40}


@pytest.fixture(scope="session")
async def services():
    client = create_client()
    db = database(client)
    await client.drop_database(db.name)
    redis = Redis.from_url(os.environ["REDIS_URL"])
    await redis.flushdb()
    await prepare_database(db)
    app.state.db, app.state.redis = db, redis
    yield db, redis
    await redis.aclose()
    await client.close()


@pytest.fixture(scope="session")
def db(services):
    return services[0]


@pytest.fixture(scope="session")
def redis(services):
    return services[1]


@pytest.fixture
async def team_plan(db):
    """A plan that allows staff, for testing roles. The one on sale allows one person."""
    await db.subscription_plans.update_one({"code": "monthly"}, {"$set": {"limits.members": 10}})
    yield
    await db.subscription_plans.update_one({"code": "monthly"}, {"$set": {"limits.members": 1}})


@pytest.fixture(autouse=True)
def no_broker(monkeypatch):
    """The engine is called directly; record instead of publishing to Celery."""
    sent: list = []

    async def fake(job_id, countdown=0):
        sent.append(job_id)

    for module in (queue,):
        monkeypatch.setattr(module, "enqueue", fake)
    from app.services import publishing
    from automation.scheduler import beat

    monkeypatch.setattr(publishing, "enqueue", fake)
    monkeypatch.setattr(beat, "enqueue", fake)
    return sent


@pytest.fixture(scope="session")
async def http(services):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        yield client


class User:
    def __init__(self, http: httpx.AsyncClient, headers: dict, email: str):
        self.http, self.headers, self.email = http, headers, email

    async def call(self, method: str, path: str, expect: int | None = None, **kwargs):
        response = await self.http.request(
            method, f"/api/v1{path}", headers=self.headers, **kwargs
        )
        if expect is None:
            assert response.is_success, response.text
        else:
            assert response.status_code == expect, response.text
        kind = response.headers.get("content-type", "")
        if response.content and kind.startswith("application/json"):
            return response.json()
        return response.content


async def sign_in(http, email: str, password: str) -> User:
    response = await http.post(
        "/api/v1/auth/login", json={"email": email, "password": password}, headers=INTERNAL
    )
    assert response.status_code == 200, response.text
    body = response.json()
    token = create_access_token(body["userId"], body["sessionId"])
    return User(http, {"Authorization": f"Bearer {token}"}, email)


@pytest.fixture
async def make_owner(http, db):
    async def make(paid: bool = True) -> User:
        email = f"{uuid.uuid4().hex[:10]}@test.example.com"
        response = await http.post("/api/v1/auth/register", headers=INTERNAL, json={
            "name": "Owner", "organizationName": "Org", "email": email,
            "password": "password-123",
        })
        assert response.status_code == 201, response.text
        if paid:
            user = await db.users.find_one({"email": email})
            member = await db.memberships.find_one({"userId": user["_id"]})
            await db.subscriptions.update_one(
                {"organizationId": member["organizationId"]},
                {"$set": {"currentPeriodEnd": now() + timedelta(days=30)}},
            )
        return await sign_in(http, email, "password-123")

    return make


@pytest.fixture
async def owner(make_owner):
    return await make_owner()


def jpeg() -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (64, 48), "blue").save(out, "JPEG")
    return out.getvalue()


PROPERTY = {
    "title": "Test house", "description": "A house", "propertyType": "house",
    "listingType": "sale", "salePrice": 1_000_000, "province": "Bangkok", "district": "Bang Na",
    "status": "active",
}


async def make_property(user: User, **changes) -> dict:
    return await user.call("POST", "/properties", json={**PROPERTY, **changes})


async def make_account(user: User, simulation: str = "success", label: str = "") -> dict:
    return await user.call("POST", "/accounts", json={
        "websiteKey": "demo", "label": label or uuid.uuid4().hex[:8],
        "credentials": {"username": "u", "password": "s3cret-value"},
        "settings": {"simulation": simulation},
    })
