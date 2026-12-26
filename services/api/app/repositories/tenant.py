"""The only way request handlers and workers reach tenant-owned data."""

from typing import Any

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.asynchronous.collection import AsyncCollection

from app.database.mongo import Doc, now
from app.errors import not_found


def oid(value: Any, what: str = "Resource") -> ObjectId:
    if isinstance(value, ObjectId):
        return value
    if isinstance(value, str) and ObjectId.is_valid(value):
        return ObjectId(value)
    raise not_found(what)


class TenantRepository:
    def __init__(self, collection: AsyncCollection[Doc], organization_id: ObjectId):
        self.collection = collection
        self.organization_id = organization_id

    def scope(self, query: Doc | None = None) -> Doc:
        # `$and` keeps a caller-supplied organizationId from replacing the tenant filter.
        base: Doc = {"organizationId": self.organization_id, "deletedAt": None}
        return {"$and": [base, query]} if query else base

    async def find_one(self, query: Doc) -> Doc | None:
        return await self.collection.find_one(self.scope(query))

    async def get(self, id_: Any, extra: Doc | None = None, what: str = "Resource") -> Doc:
        query: Doc = {"_id": oid(id_, what), **(extra or {})}
        doc = await self.find_one(query)
        if not doc:
            raise not_found(what)
        return doc

    async def find(
        self, query: Doc | None = None, sort: list[tuple[str, int]] | None = None,
        skip: int = 0, limit: int = 0, projection: Doc | None = None,
    ) -> list[Doc]:
        cursor = self.collection.find(self.scope(query), projection)
        if sort:
            cursor = cursor.sort(sort)
        return await cursor.skip(skip).limit(limit).to_list()

    async def count(self, query: Doc | None = None) -> int:
        return await self.collection.count_documents(self.scope(query))

    async def insert(self, doc: Doc) -> Doc:
        stamp = now()
        doc = {
            **doc, "organizationId": self.organization_id,
            "createdAt": stamp, "updatedAt": stamp, "deletedAt": None,
        }
        doc["_id"] = (await self.collection.insert_one(doc)).inserted_id
        return doc

    async def update(self, query: Doc, set_: Doc, unset: list[str] | None = None) -> Doc | None:
        change: Doc = {"$set": {**set_, "updatedAt": now()}}
        if unset:
            change["$unset"] = dict.fromkeys(unset, "")
        return await self.collection.find_one_and_update(
            self.scope(query), change, return_document=ReturnDocument.AFTER
        )

    async def update_many(self, query: Doc, set_: Doc) -> int:
        result = await self.collection.update_many(
            self.scope(query), {"$set": {**set_, "updatedAt": now()}}
        )
        return result.modified_count

    async def soft_delete(self, query: Doc) -> int:
        return await self.update_many(query, {"deletedAt": now()})

    async def aggregate(self, pipeline: list[Doc]) -> list[Doc]:
        cursor = await self.collection.aggregate([{"$match": self.scope()}, *pipeline])
        return await cursor.to_list()
