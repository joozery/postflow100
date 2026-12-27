"""Contract every website integration implements. See docs/ADAPTERS.md."""

from abc import ABC, abstractmethod
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any

from app.database.mongo import Database


class Capability(StrEnum):
    VALIDATE_ACCOUNT = "validate_account"
    VALIDATE_PROPERTY = "validate_property"
    MAP_CATEGORIES = "map_categories"
    MAP_LOCATION = "map_location"
    UPLOAD_IMAGES = "upload_images"
    CREATE = "create_listing"
    UPDATE = "update_listing"
    RENEW = "renew_listing"
    DELETE = "delete_listing"
    GET_URL = "retrieve_url"
    VERIFY = "verify_result"


class Method(StrEnum):
    OFFICIAL_API = "official_api"
    BROWSER = "browser"
    MANUAL = "manual"


class AdapterError(Exception):
    code = "ADAPTER_ERROR"


class TransientError(AdapterError):
    """Nothing was submitted; safe to try again."""

    code = "TRANSIENT"


class PermanentError(AdapterError):
    """The website refused; retrying will not help."""

    code = "REJECTED"


class VerificationRequired(AdapterError):
    """A person must complete CAPTCHA / OTP / MFA. Never automate around it."""

    code = "VERIFICATION_REQUIRED"


class UncertainSubmission(AdapterError):
    """The submit request may or may not have reached the website."""

    code = "SUBMISSION_UNCERTAIN"


@dataclass
class Listing:
    external_id: str
    url: str


@dataclass
class Image:
    filename: str
    content_type: str
    load: Callable[[], Awaitable[bytes]]


@dataclass
class FieldSpec:
    name: str
    label: str
    kind: str = "text"  # text | password | select
    required: bool = True
    options: list[str] = field(default_factory=list)


@dataclass
class Context:
    db: Database
    organization_id: Any
    account_id: Any
    credentials: dict[str, str]
    settings: dict[str, str]
    attempt: int = 1
    verification_completed: bool = False
    step_delay: float = 0
    reference: str = ""  # property code: how a listing is recognised on the website
    session_state: dict | None = None  # browser cookies; persisted encrypted
    scratch: dict = field(default_factory=dict)  # per-run resources, freed by `close`
    # Shows a picture (CAPTCHA, question) to the account owner and returns what they typed,
    # or None when nobody answered in time.
    ask_human: Callable[[bytes], Awaitable[str | None]] | None = None


class WebsiteAdapter(ABC):
    key: str
    name: str
    method: Method
    is_demo = False
    capabilities: frozenset[Capability]
    rate_limit_per_minute: int = 10
    credential_fields: list[FieldSpec] = []
    setting_fields: list[FieldSpec] = []
    custom_fields: list[FieldSpec] = []

    @abstractmethod
    async def validate_account(self, ctx: Context) -> None:
        """Raise an AdapterError when the account cannot be used."""

    def validate_property(self, data: dict) -> list[str]:
        return []

    def map_property(self, data: dict, custom: dict[str, str]) -> dict:
        return {**data, **custom}

    @abstractmethod
    async def authenticate(self, ctx: Context) -> None: ...

    async def close(self, ctx: Context) -> None:
        """Release whatever `authenticate` opened. Always called."""
        return None

    async def upload_images(self, ctx: Context, images: list[Image]) -> list[str]:
        raise PermanentError("This website does not support image upload")

    @abstractmethod
    async def create_listing(
        self, ctx: Context, payload: dict, images: list[str], idempotency_key: str
    ) -> Listing: ...

    async def find_listing(self, ctx: Context, idempotency_key: str) -> Listing | None:
        raise NotImplementedError  # only called when Capability.VERIFY is declared

    async def already_listed(
        self, ctx: Context, payload: dict, idempotency_key: str
    ) -> Listing | None:
        """A listing of this property that is already there. None proves nothing."""
        return None

    async def update_listing(self, ctx: Context, external_id: str, payload: dict) -> None:
        raise PermanentError("This website does not support updating")

    async def renew_listing(self, ctx: Context, external_id: str) -> None:
        raise PermanentError("This website does not support renewing")

    async def delete_listing(self, ctx: Context, external_id: str) -> None:
        raise PermanentError("This website does not support deleting")
