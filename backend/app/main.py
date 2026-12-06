"""FastAPI entry point. Run locally with: uvicorn app.main:app --reload --port 8000"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import Settings, get_settings
from app.services.data_store import DataStore
from app.services.errors import DataNotLoadedError, NotFoundError


def create_app(settings: Settings | None = None) -> FastAPI:
    """App factory, so tests or scripts can build an app with custom settings."""
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.data_store = DataStore(settings.data_dir).load()
        yield

    app = FastAPI(
        title=settings.app_name,
        description=settings.app_description,
        version=settings.app_version,
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )
    # Boundaries and project points are a few MB of JSON; gzip cuts them to about a fifth.
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.include_router(api_router)

    @app.exception_handler(NotFoundError)
    async def not_found(_: Request, exc: NotFoundError) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(DataNotLoadedError)
    async def data_not_loaded(_: Request, exc: DataNotLoadedError) -> JSONResponse:
        return JSONResponse(status_code=503, content={"detail": str(exc)})

    return app


app = create_app()
