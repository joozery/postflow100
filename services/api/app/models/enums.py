from enum import StrEnum


class Role(StrEnum):
    OWNER = "owner"
    AGENT = "agent"
    VIEWER = "viewer"


class PropertyType(StrEnum):
    HOUSE = "house"
    CONDO = "condominium"
    TOWNHOUSE = "townhouse"
    APARTMENT = "apartment"
    LAND = "land"
    COMMERCIAL = "commercial"
    OFFICE = "office"
    WAREHOUSE = "warehouse"


class ListingType(StrEnum):
    SALE = "sale"
    RENT = "rent"


class PropertyStatus(StrEnum):
    DRAFT = "draft"
    ACTIVE = "active"
    ARCHIVED = "archived"


class JobStatus(StrEnum):
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    QUEUED = "queued"
    PROCESSING = "processing"
    AUTHENTICATING = "authenticating"
    UPLOADING = "uploading_images"
    PUBLISHING = "publishing"
    VERIFICATION = "verification_required"
    SUCCESS = "success"
    FAILED = "failed"
    CANCELLED = "cancelled"


class JobAction(StrEnum):
    PUBLISH = "publish"
    UPDATE = "update"
    RENEW = "renew"
    DELETE = "delete"


RUNNING_STATUSES = (
    JobStatus.PROCESSING, JobStatus.AUTHENTICATING, JobStatus.UPLOADING, JobStatus.PUBLISHING
)
ACTIVE_STATUSES = (JobStatus.QUEUED, *RUNNING_STATUSES)
ROLES = tuple(r.value for r in Role)
PROPERTY_STATUSES = tuple(s.value for s in PropertyStatus)
JOB_STATUSES = tuple(s.value for s in JobStatus)
