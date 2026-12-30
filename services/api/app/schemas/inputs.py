from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, AwareDatetime, EmailStr, Field

from app.models.enums import JobAction, ListingType, PropertyStatus, PropertyType, Role
from app.schemas.common import Schema

Password = Field(min_length=8, max_length=128)


class RegisterIn(Schema):
    name: str = Field(min_length=1, max_length=100)
    organizationName: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Password


class LoginIn(Schema):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class PasswordIn(Schema):
    currentPassword: str = Field(min_length=1, max_length=128)
    newPassword: str = Password


class NearbyPlace(Schema):
    name: str = Field(min_length=1, max_length=120)
    distanceKm: float | None = Field(None, ge=0, le=1000)


class Contact(Schema):
    name: str = Field("", max_length=100)
    phone: str = Field("", max_length=40)
    email: str = Field("", max_length=120)
    lineId: str = Field("", max_length=60)


def _national_id(value: str) -> str:
    """Empty, or 13 digits of which the last one checks the others."""
    digits = value.replace("-", "").replace(" ", "")
    if not digits:
        return ""
    if len(digits) != 13 or not (digits.isascii() and digits.isdigit()):
        raise ValueError("A national ID has 13 digits")
    total = sum(int(d) * (13 - i) for i, d in enumerate(digits[:12]))
    if (11 - total % 11) % 10 != int(digits[12]):
        raise ValueError("The national ID is not correct")
    return digits


class SavedContactIn(Schema):
    """What is left out stays as it was; an empty national ID removes it."""

    contact: Contact | None = None
    nationalId: Annotated[str, Field(max_length=20), AfterValidator(_national_id)] | None = None


class PropertyFields(Schema):
    """Every field is optional so drafts can be saved; publishing checks completeness."""

    code: str | None = Field(None, max_length=40)
    title: str | None = Field(None, max_length=200)
    description: str | None = Field(None, max_length=10_000)
    propertyType: PropertyType | None = None
    listingType: ListingType | None = None
    salePrice: float | None = Field(None, ge=0, le=1e12)
    rentalPrice: float | None = Field(None, ge=0, le=1e10)
    province: str | None = Field(None, max_length=100)
    district: str | None = Field(None, max_length=100)
    subdistrict: str | None = Field(None, max_length=100)
    postalCode: str | None = Field(None, pattern=r"^(\d{5})?$")
    address: str | None = Field(None, max_length=500)
    projectName: str | None = Field(None, max_length=150)
    building: str | None = Field(None, max_length=60)
    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)
    bedrooms: int | None = Field(None, ge=0, le=200)
    bathrooms: int | None = Field(None, ge=0, le=200)
    parkingSpaces: int | None = Field(None, ge=0, le=1000)
    landArea: float | None = Field(None, ge=0, le=1e9)
    usableArea: float | None = Field(None, ge=0, le=1e9)
    floorNumber: int | None = Field(None, ge=-10, le=300)
    facilities: list[str] | None = Field(None, max_length=50)
    nearbyLocations: list[NearbyPlace] | None = Field(None, max_length=50)
    contact: Contact | None = None
    categoryId: str | None = None
    assignedAgentId: str | None = None
    status: PropertyStatus | None = None


class BulkIn(Schema):
    ids: list[str] = Field(min_length=1, max_length=200)
    action: Literal["archive", "delete", "activate"]


class PresignIn(Schema):
    filename: str = Field(min_length=1, max_length=200)
    contentType: Literal["image/jpeg", "image/png", "image/webp"]
    size: int = Field(gt=0)


class MapLinkIn(Schema):
    text: str = Field(min_length=3, max_length=2000)


class OrderIn(Schema):
    imageIds: list[str] = Field(min_length=1, max_length=100)
    coverId: str | None = None


class SkipIn(Schema):
    websiteKeys: list[str] = Field(max_length=200)


class ShortlistContact(Schema):
    name: str = Field("", max_length=100)
    phone: str = Field("", max_length=40)
    lineId: str = Field("", max_length=60)


class ShortlistIn(Schema):
    title: str = Field(min_length=1, max_length=120)
    message: str = Field("", max_length=1000)
    propertyIds: list[str] = Field(min_length=1, max_length=50)
    contact: ShortlistContact
    showLocation: bool = False
    active: bool = True


class ShortlistViewIn(Schema):
    visitorId: str = Field(pattern=r"^[A-Za-z0-9-]{16,64}$")
    propertyId: str | None = Field(None, max_length=24)
    opened: bool = False


class CategoryIn(Schema):
    name: str = Field(min_length=1, max_length=80)


class AccountIn(Schema):
    websiteKey: str
    label: str = Field(min_length=1, max_length=80)
    credentials: dict[str, str]
    settings: dict[str, str] = Field(default_factory=dict)


class CampaignTargets(Schema):
    propertyIds: list[str] = Field(min_length=1, max_length=100)
    accountIds: list[str] = Field(min_length=1, max_length=100)
    custom: dict[str, dict[str, str]] = Field(default_factory=dict)
    scheduledAt: AwareDatetime | None = None


class CampaignIn(CampaignTargets):
    name: str = Field(min_length=1, max_length=120)


class ListingActionIn(Schema):
    action: Literal[JobAction.UPDATE, JobAction.RENEW, JobAction.DELETE]


class AutoRenewIn(Schema):
    enabled: bool


class MemberIn(Schema):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Password
    role: Role


class MemberPatch(Schema):
    role: Role


class OrganizationIn(Schema):
    name: str = Field(min_length=1, max_length=120)


class OrganizationLogoCompleteIn(Schema):
    key: str = Field(min_length=1, max_length=300)


class ReadIn(Schema):
    ids: list[str] | None = None
    before: datetime | None = None


class ChallengeIn(Schema):
    answer: str = Field(min_length=1, max_length=50)
