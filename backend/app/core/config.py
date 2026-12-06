"""Application settings, read from environment variables or a local `.env` file."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_ROOT / ".env", env_prefix="DSS_", extra="ignore")

    app_name: str = "AGAPe API"
    app_description: str = (
        "AGAPe: LGU disaster budget decision support. Checks Local DRRM Fund budgets against RA 10121, compares "
        "risk with spending effort and suggests allocations. Advisory with legal citations, not legal rulings."
    )
    app_version: str = "0.1.0"
    environment: str = "development"

    # Comma-separated in the env var, e.g. DSS_CORS_ORIGINS=http://localhost:3000,https://app.vercel.app
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])

    # Processed parquet/CSV tables built by the ETL scripts (P1).
    data_dir: Path = BACKEND_ROOT / "data" / "processed"


@lru_cache
def get_settings() -> Settings:
    """Cached so every request shares one Settings instance; override in tests via dependency_overrides."""
    return Settings()
