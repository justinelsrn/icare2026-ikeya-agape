"""Single place where feature routers are registered (monitor, evaluate, advise... in P2)."""

from fastapi import APIRouter

from app.api.routes import health

api_router = APIRouter()
api_router.include_router(health.router)
