"""Single place where feature routers are registered."""

from fastapi import APIRouter

from app.api.routes import advise, evidence, health, impact_monitoring, lgus, map, reference

api_router = APIRouter()
for module in (health, lgus, map, advise, evidence, impact_monitoring, reference):
    api_router.include_router(module.router)
