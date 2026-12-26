"""Point .env at a MongoDB server. The password is typed here and never echoed.

    cd services && uv run python ../scripts/set_mongo.py db.example.com:27017 post100
"""

import sys
from getpass import getpass
from pathlib import Path
from urllib.parse import quote_plus

from pymongo import MongoClient
from pymongo.errors import PyMongoError

if len(sys.argv) != 3:
    raise SystemExit(__doc__)
host, database = sys.argv[1:]
env = Path(__file__).resolve().parent.parent / ".env"

user = input("MongoDB username: ").strip()
password = getpass("MongoDB password (hidden): ")
auth_source = input("Authentication database [admin]: ").strip() or "admin"
url = (f"mongodb://{quote_plus(user)}:{quote_plus(password)}@{host}/"
       f"?authSource={quote_plus(auth_source)}")

try:
    client = MongoClient(url, serverSelectionTimeoutMS=8000)
    existing = client[database].list_collection_names()
except PyMongoError as exc:
    # Only the type: driver messages can include connection details.
    raise SystemExit(f"Could not sign in ({type(exc).__name__}); .env is unchanged") from None

lines = [
    line for line in env.read_text().splitlines()
    if not line.startswith(("MONGODB_URL=", "MONGODB_DB="))
]
env.write_text("\n".join([*lines, f"MONGODB_URL={url}", f"MONGODB_DB={database}"]) + "\n")
env.chmod(0o600)
print(f"Connected. {len(existing)} collections already in {database}. .env updated.")
print("Next: uv run python ../scripts/init_db.py, then restart scripts/dev.sh")
