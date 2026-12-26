"""SIMULATED website. Nothing leaves this system; its "remote" data is a Mongo collection.

The account setting `simulation` reproduces the failure modes a real website has.
"""

import asyncio
import secrets

from app.config import get_settings
from app.database.mongo import now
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

SIMULATIONS = ["success", "transient_error", "rejected", "verification_required",
               "uncertain_submission"]


class DemoWebsiteAdapter(WebsiteAdapter):
    key = "demo"
    name = "Demo Website (simulated)"
    method = Method.OFFICIAL_API
    is_demo = True
    capabilities = frozenset(Capability)
    rate_limit_per_minute = 30
    credential_fields = [
        FieldSpec("username", "Username"),
        FieldSpec("password", "Password", "password"),
    ]
    setting_fields = [FieldSpec("simulation", "Simulation", "select", False, SIMULATIONS)]
    custom_fields = [
        FieldSpec("headline", "Headline override", required=False),
        FieldSpec("highlight", "Highlight", "select", False, ["none", "featured", "urgent"]),
    ]

    async def _wait(self, ctx: Context) -> None:
        await asyncio.sleep(ctx.step_delay)

    async def validate_account(self, ctx: Context) -> None:
        await self._wait(ctx)
        if not ctx.credentials.get("username") or not ctx.credentials.get("password"):
            raise PermanentError("Username and password are required")

    def validate_property(self, data: dict) -> list[str]:
        return ["title must be at most 150 characters"] if len(data.get("title", "")) > 150 else []

    def map_property(self, data: dict, custom: dict[str, str]) -> dict:
        price = data.get("rentalPrice" if data.get("listingType") == "rent" else "salePrice")
        return {
            "title": custom.get("headline") or data.get("title"),
            "description": data.get("description"),
            "category": f"{data.get('listingType')}/{data.get('propertyType')}",
            "location": " / ".join(
                filter(None, (data.get("province"), data.get("district"),
                              data.get("subdistrict")))
            ),
            "price": price,
            "highlight": custom.get("highlight") or "none",
        }

    async def authenticate(self, ctx: Context) -> None:
        await self.validate_account(ctx)
        if ctx.settings.get("simulation") == "verification_required" \
                and not ctx.verification_completed:
            raise VerificationRequired("Simulated OTP step. Confirm it, then resume the job")

    async def upload_images(self, ctx: Context, images: list[Image]) -> list[str]:
        references = []
        for image in images:
            data = await image.load()
            references.append(f"demo-img-{len(data)}-{secrets.token_hex(4)}")
        await self._wait(ctx)
        return references

    def _listing(self, external_id: str) -> Listing:
        base = get_settings().public_api_url
        return Listing(external_id, f"{base}/api/v1/demo-site/listings/{external_id}")

    async def create_listing(
        self, ctx: Context, payload: dict, images: list[str], idempotency_key: str
    ) -> Listing:
        await self._wait(ctx)
        mode = ctx.settings.get("simulation", "success")
        if mode == "rejected":
            raise PermanentError("Simulated rejection by the website")
        if mode == "transient_error" and ctx.attempt == 1:
            raise TransientError("Simulated temporary outage")
        external_id = f"DEMO-{secrets.token_hex(8).upper()}"
        await ctx.db.demo_remote_listings.insert_one({
            "idempotencyKey": idempotency_key, "externalId": external_id,
            "accountId": ctx.account_id, "payload": payload, "images": len(images),
            "createdAt": now(), "renewedAt": None,
        })
        if mode == "uncertain_submission":
            raise UncertainSubmission("Simulated: connection lost after submitting")
        return self._listing(external_id)

    async def find_listing(self, ctx: Context, idempotency_key: str) -> Listing | None:
        row = await ctx.db.demo_remote_listings.find_one(
            {"idempotencyKey": idempotency_key, "accountId": ctx.account_id}
        )
        return self._listing(row["externalId"]) if row else None

    async def _change(self, ctx: Context, external_id: str, set_: dict) -> None:
        await self._wait(ctx)
        result = await ctx.db.demo_remote_listings.update_one(
            {"externalId": external_id, "accountId": ctx.account_id}, {"$set": set_}
        )
        if not result.matched_count:
            raise PermanentError("The listing no longer exists on the website")

    async def update_listing(self, ctx: Context, external_id: str, payload: dict) -> None:
        await self._change(ctx, external_id, {"payload": payload})

    async def renew_listing(self, ctx: Context, external_id: str) -> None:
        await self._change(ctx, external_id, {"renewedAt": now()})

    async def delete_listing(self, ctx: Context, external_id: str) -> None:
        await self._wait(ctx)
        await ctx.db.demo_remote_listings.delete_one(
            {"externalId": external_id, "accountId": ctx.account_id}
        )
