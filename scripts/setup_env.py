#!/usr/bin/env python3
"""Create .env from .env.example with fresh random secrets. Never overwrites."""

import base64
import secrets
from pathlib import Path

root = Path(__file__).resolve().parent.parent
target = root / ".env"
if target.exists():
    raise SystemExit(".env already exists; leaving it unchanged")

values = {
    "API_TOKEN_SECRET": secrets.token_urlsafe(48),
    "INTERNAL_API_SECRET": secrets.token_urlsafe(48),
    "AUTH_SECRET": secrets.token_urlsafe(48),
    "MONGO_ROOT_PASSWORD": secrets.token_urlsafe(24),
    "REDIS_PASSWORD": secrets.token_urlsafe(24),
    "CREDENTIALS_ENCRYPTION_KEY": base64.b64encode(secrets.token_bytes(32)).decode(),
}
lines = []
for line in (root / ".env.example").read_text().splitlines():
    name = line.split("=", 1)[0]
    lines.append(f"{name}={values[name]}" if name in values else line)
target.touch(mode=0o600)
target.write_text("\n".join(lines) + "\n")
print(f"wrote {target}")
