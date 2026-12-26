from datetime import UTC, datetime
from typing import Any

from bson import ObjectId
from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase

from app.config import get_settings

Doc = dict[str, Any]
Database = AsyncDatabase[Doc]


def create_client() -> AsyncMongoClient[Doc]:
    return AsyncMongoClient(
        get_settings().mongodb_url, tz_aware=True, serverSelectionTimeoutMS=5000
    )


def database(client: AsyncMongoClient[Doc]) -> Database:
    return client[get_settings().mongodb_db]


def now() -> datetime:
    return datetime.now(UTC)


def serialize(value: Any) -> Any:
    """Mongo document -> JSON friendly structure (`_id` becomes `id`)."""
    if isinstance(value, dict):
        return {("id" if k == "_id" else k): serialize(v) for k, v in value.items()}
    if isinstance(value, list):
        return [serialize(v) for v in value]
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, datetime):
        return value.isoformat()
    return value
