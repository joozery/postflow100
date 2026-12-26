import base64
import json
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import get_settings


def _cipher() -> AESGCM:
    key = base64.b64decode(get_settings().credentials_encryption_key)
    if len(key) != 32:
        raise RuntimeError("CREDENTIALS_ENCRYPTION_KEY must be 32 bytes, base64 encoded")
    return AESGCM(key)


def encrypt_json(data: dict, context: str) -> dict:
    """`context` (tenant and account id) is authenticated, so blobs cannot be moved."""
    nonce = os.urandom(12)
    sealed = _cipher().encrypt(nonce, json.dumps(data).encode(), context.encode())
    return {"v": 1, "nonce": nonce, "data": sealed}


def decrypt_json(blob: dict, context: str) -> dict:
    return json.loads(_cipher().decrypt(blob["nonce"], blob["data"], context.encode()))


def account_context(organization_id: object, account_id: object) -> str:
    return f"{organization_id}:{account_id}"
