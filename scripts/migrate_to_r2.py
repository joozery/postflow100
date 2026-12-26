"""Copy listing photos from local disk to the bucket in .env. Payment slips are left behind.

    cd services && PYTHONPATH=api:. uv run python ../scripts/migrate_to_r2.py
"""

import asyncio
import mimetypes
from pathlib import Path

from app.config import get_settings
from app.services.storage import S3Storage


async def main() -> None:
    root, storage = Path(get_settings().local_storage_dir), S3Storage()
    copied = 0
    for path in root.rglob("*"):  # noqa: ASYNC240 -- one-off script
        key = path.relative_to(root).as_posix()
        if not path.is_file() or key.startswith("slips/") or path.name.startswith("."):
            continue
        kind = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        await storage.put(key, path.read_bytes(), kind)
        copied += 1
    print(f"copied {copied} files")


asyncio.run(main())
