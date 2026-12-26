"""Create collections, validators, indexes, plans and the website registry.

    cd services && uv run python ../scripts/init_db.py
"""

import asyncio
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent / "services" / p) for p in ("api", ".")]

from app.database.mongo import create_client, database  # noqa: E402
from app.main import prepare_database  # noqa: E402


async def main() -> None:
    client = create_client()
    await prepare_database(database(client))
    await client.close()
    print("database ready")


asyncio.run(main())
