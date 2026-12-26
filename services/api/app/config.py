from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]  # repository root (or /app in containers)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    environment: str = "development"
    mongodb_url: str = "mongodb://127.0.0.1:27017"
    mongodb_db: str = "post100"
    redis_url: str = "redis://127.0.0.1:6379/0"

    api_token_secret: str = Field(min_length=32)
    internal_api_secret: str = Field(min_length=32)
    credentials_encryption_key: str  # base64, 32 bytes
    api_token_ttl_seconds: int = 300
    session_ttl_days: int = 7
    cors_origins: str = "http://localhost:3100"

    storage_driver: str = "local"  # local | s3
    local_storage_dir: str = str(ROOT / "storage")
    public_api_url: str = "http://localhost:8100"
    s3_endpoint_url: str = ""
    s3_bucket: str = "post100"
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_region: str = "auto"
    s3_public_url: str = ""  # public bucket address for listing photos (r2.dev or own domain)
    max_image_bytes: int = 10 * 1024 * 1024

    # Slip verification. Empty = every slip is reviewed by a person.
    slip2go_api_url: str = ""  # shown in the Slip2Go dashboard
    slip2go_secret_key: str = ""

    job_max_attempts: int = 3
    job_timeout_seconds: int = 300
    job_retry_base_seconds: int = 20
    worker_concurrency: int = 4
    demo_step_delay_seconds: float = 1.0

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
