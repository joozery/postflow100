from typing import Any

from pydantic import BaseModel, ConfigDict


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, use_enum_values=True)


def page(items: list[Any], total: int, number: int, size: int) -> dict:
    return {"items": items, "total": total, "page": number, "pageSize": size}
