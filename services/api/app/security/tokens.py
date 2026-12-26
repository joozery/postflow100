from datetime import UTC, datetime, timedelta

import jwt

from app.config import get_settings

AUDIENCE = "post100-api"
ISSUER = "post100-web"


def create_access_token(user_id: str, session_id: str, ttl: int | None = None) -> str:
    """Same format the web app signs in `apps/web/app/api/token/route.ts`."""
    s = get_settings()
    now = datetime.now(UTC)
    claims = {
        "sub": user_id, "sid": session_id, "aud": AUDIENCE, "iss": ISSUER, "iat": now,
        "exp": now + timedelta(seconds=ttl or s.api_token_ttl_seconds),
    }
    return jwt.encode(claims, s.api_token_secret, algorithm="HS256")


def decode_access_token(token: str) -> dict:
    return jwt.decode(
        token, get_settings().api_token_secret, algorithms=["HS256"], audience=AUDIENCE,
        issuer=ISSUER, options={"require": ["exp", "sub", "sid"]},
    )
