"""Automatic slip verification with Slip2Go (the qr-base64 endpoint of https://slip2go.com).

Only a slip that passes every check is approved without a person. A slip that is
clearly unusable is refused; anything else waits for the platform admin.
"""

import base64
import logging
from dataclasses import dataclass
from datetime import datetime, timedelta

import httpx

from app.config import get_settings
from app.database.mongo import now

log = logging.getLogger("post100.slipcheck")

VALID = "200200"  # found and every condition matched
REFUSED = {
    "200402": "SLIP_AMOUNT",
    "200404": "SLIP_NOT_FOUND",
    "200406": "SLIP_NOT_FOUND",
    "200500": "SLIP_FRAUD",
    "200501": "SLIP_DUPLICATE",
    # "Same request again": no verdict, so it must not slip through to the review queue.
    "400409": "SLIP_BUSY",
    "429000": "SLIP_BUSY",
}
MAX_AGE = timedelta(days=7)  # an old transfer must not buy a new membership


@dataclass
class SlipResult:
    outcome: str  # approved | refused | review
    code: str = ""
    trans_ref: str | None = None


def enabled() -> bool:
    settings = get_settings()
    return bool(settings.slip2go_api_url and settings.slip2go_secret_key)


async def _request(payload: dict) -> dict:
    settings = get_settings()
    url = f"{settings.slip2go_api_url.rstrip('/')}/api/verify-slip/qr-base64/info"
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            url, json={"payload": payload},
            headers={"Authorization": f"Bearer {settings.slip2go_secret_key}"},
        )
    return response.json()


async def check(image: bytes, content_type: str, account_number: str, amount: int) -> SlipResult:
    if not enabled() or not account_number:
        return SlipResult("review", "not_configured")
    conditions = {
        "checkDuplicate": True,
        "checkReceiver": [{"accountNumber": "".join(c for c in account_number if c.isdigit())}],
        "checkAmount": {"type": "eq", "amount": str(amount)},
    }
    encoded = base64.b64encode(image).decode()
    try:
        body = await _request({
            "imageBase64": f"data:{content_type};base64,{encoded}",
            "checkCondition": conditions,
        })
        code = str(body.get("code", ""))
    except (httpx.HTTPError, ValueError, AttributeError) as exc:
        # Only the type: the message could include request headers.
        log.warning("slip check unavailable: %s", type(exc).__name__)
        return SlipResult("review", "unavailable")
    if code in REFUSED:
        return SlipResult("refused", code)
    data = body.get("data") or {}
    trans_ref = data.get("transRef") or None
    if code != VALID:
        return SlipResult("review", code, trans_ref)
    # Checked again here: never approve on the status code alone.
    try:
        paid_at = datetime.fromisoformat(str(data["dateTime"]).replace("Z", "+00:00"))
        fresh = now() - paid_at <= MAX_AGE
        exact = float(data["amount"]) == amount
    except (KeyError, ValueError, TypeError):
        return SlipResult("review", "unreadable", trans_ref)
    if not (trans_ref and fresh and exact):
        return SlipResult("review", "needs_review", trans_ref)
    return SlipResult("approved", code, trans_ref)
