"""Make a registered user the platform super admin (approves payments).

    cd services && uv run python ../scripts/make_admin.py you@example.com
"""

import asyncio
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent / "services" / p) for p in ("api", ".")]

from app.database.mongo import create_client, database  # noqa: E402


async def main(email: str) -> None:
    client = create_client()
    result = await database(client).users.update_one(
        {"email": email.lower()}, {"$set": {"isSuperAdmin": True}}
    )
    await client.close()
    if not result.matched_count:
        raise SystemExit("No user with that e-mail; register first")
    print("done; reload the web page")


if len(sys.argv) != 2:
    raise SystemExit(__doc__)
asyncio.run(main(sys.argv[1]))
