"""Cloudflare R2 / S3 in production; a signed local-disk imitation for development."""

import asyncio
import hashlib
import hmac
import time
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

import boto3
from botocore.config import Config

from app.config import get_settings
from app.errors import forbidden, not_found

URL_TTL = 3600


def sign(method: str, key: str, expires: int, extra: str = "") -> str:
    message = f"{method}\n{key}\n{expires}\n{extra}".encode()
    key_bytes = get_settings().internal_api_secret.encode()
    return hmac.new(key_bytes, message, hashlib.sha256).hexdigest()


def check_signature(method: str, key: str, expires: int, signature: str, extra: str = "") -> None:
    expected = sign(method, key, expires, extra)
    if expires < time.time() or not hmac.compare_digest(expected, signature):
        raise forbidden("Invalid or expired file link")


def _api_url(key: str, method: str, expires: int, extra: str = "") -> str:
    signature = sign(method, key, expires, extra)
    base = get_settings().public_api_url
    return f"{base}/api/v1/files/{quote(key)}?exp={expires}&sig={signature}"


def api_upload_target(key: str, content_type: str, size: int) -> dict:
    """Uploads go through our API, so the bucket needs no CORS rules."""
    url = _api_url(key, "PUT", int(time.time()) + 600, str(size))
    return {"url": f"{url}&size={size}", "headers": {"Content-Type": content_type}}


class LocalStorage:
    def path(self, key: str) -> Path:
        root = Path(get_settings().local_storage_dir).resolve()
        target = (root / key).resolve()
        if not target.is_relative_to(root):
            raise forbidden("Invalid file key")
        return target

    def upload_target(self, key: str, content_type: str, size: int) -> dict:
        return api_upload_target(key, content_type, size)

    def url(self, key: str) -> str:
        # Rounded expiry keeps URLs stable so browsers can cache images.
        return _api_url(key, "GET", (int(time.time()) // URL_TTL + 2) * URL_TTL)

    async def put(self, key: str, data: bytes, content_type: str) -> None:
        def write() -> None:
            path = self.path(key)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)

        await asyncio.to_thread(write)

    async def get(self, key: str) -> bytes:
        try:
            return await asyncio.to_thread(self.path(key).read_bytes)
        except FileNotFoundError as exc:
            raise not_found("File") from exc

    async def size(self, key: str) -> int:
        path = self.path(key)
        if not path.is_file():
            raise not_found("File")
        return path.stat().st_size

    async def delete(self, key: str) -> None:
        await asyncio.to_thread(self.path(key).unlink, True)


class S3Storage:
    def __init__(self) -> None:
        s = get_settings()
        self.bucket = s.s3_bucket
        self.client = boto3.client(
            "s3", endpoint_url=s.s3_endpoint_url or None, region_name=s.s3_region,
            aws_access_key_id=s.s3_access_key_id, aws_secret_access_key=s.s3_secret_access_key,
            config=Config(signature_version="s3v4"),
        )

    def upload_target(self, key: str, content_type: str, size: int) -> dict:
        return api_upload_target(key, content_type, size)

    def url(self, key: str) -> str:
        if public := get_settings().s3_public_url:
            return f"{public.rstrip('/')}/{quote(key)}"
        return self.client.generate_presigned_url(
            "get_object", ExpiresIn=URL_TTL, Params={"Bucket": self.bucket, "Key": key}
        )

    async def put(self, key: str, data: bytes, content_type: str) -> None:
        await asyncio.to_thread(
            self.client.put_object, Bucket=self.bucket, Key=key, Body=data,
            ContentType=content_type,
        )

    async def get(self, key: str) -> bytes:
        def read() -> bytes:
            return self.client.get_object(Bucket=self.bucket, Key=key)["Body"].read()

        return await asyncio.to_thread(read)

    async def size(self, key: str) -> int:
        head = await asyncio.to_thread(self.client.head_object, Bucket=self.bucket, Key=key)
        return head["ContentLength"]

    async def delete(self, key: str) -> None:
        await asyncio.to_thread(self.client.delete_object, Bucket=self.bucket, Key=key)


@lru_cache
def get_storage() -> LocalStorage | S3Storage:
    return S3Storage() if get_settings().storage_driver == "s3" else LocalStorage()


def get_private_storage() -> LocalStorage:
    """Payment slips carry personal data and never go to the publicly readable bucket."""
    return LocalStorage()
