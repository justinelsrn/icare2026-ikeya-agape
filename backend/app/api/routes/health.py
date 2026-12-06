from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.health import HealthResponse
from app.services.data_store import DataStore, get_data_store

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthResponse)
def health(
    settings: Annotated[Settings, Depends(get_settings)],
    store: Annotated[DataStore, Depends(get_data_store)],
) -> HealthResponse:
    """Liveness check; also used to warm the free-tier host before the demo."""
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        environment=settings.environment,
        tables_loaded=store.table_names,
    )
