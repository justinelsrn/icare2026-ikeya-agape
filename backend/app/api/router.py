"""Single place where feature routers are registered."""

from fastapi import APIRouter

from app.api.routes import advise, evidence, health, lgus, map, reference

api_router = APIRouter()
for module in (health, lgus, map, advise, evidence, reference):
    api_router.include_router(module.router)
