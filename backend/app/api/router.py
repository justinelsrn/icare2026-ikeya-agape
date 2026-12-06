"""Single place where feature routers are registered."""

from fastapi import APIRouter

from app.api.routes import advise, health, lgus, map, reference

api_router = APIRouter()
for module in (health, lgus, map, advise, reference):
    api_router.include_router(module.router)
