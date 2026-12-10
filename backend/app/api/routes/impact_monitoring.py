"""Previous flood-control works section: completed DPWH flood-control works in an LGU, on its modeled flood map."""

import json
from typing import Annotated

from fastapi import APIRouter, Depends

from app.domain import impact_monitoring as im
from app.domain import timeliness
from app.domain.beneficiaries import flood_zone_residents
from app.schemas.impact_monitoring import ImpactMonitoringResponse, LguFloodMapResponse
from app.services.errors import NotFoundError
from app.services.repository import LguRepository, get_repository

router = APIRouter(prefix="/lgus", tags=["impact monitoring"])


@router.get("/{psgc}/impact-monitoring", response_model=ImpactMonitoringResponse)
def impact_monitoring(psgc: str, repo: Annotated[LguRepository, Depends(get_repository)]) -> ImpactMonitoringResponse:
    lgu = repo.get(psgc)
    projects = repo.impact_monitoring_projects(psgc)
    shapes = repo.impact_monitoring_map(psgc)
    typical = timeliness.lookup(repo.intervention_timeliness(), lgu.get("region"))
    return ImpactMonitoringResponse(
        psgc=psgc,
        name=lgu["name"],
        first_year=im.FIRST_YEAR,
        total_projects=len(projects),
        unmapped_projects=int((~projects["verified"]).sum()),
        projects=im.recent_projects(projects, typical),
        works_by_flood_zone=im.works_by_flood_zone(shapes, projects),
        flood_zone_residents=flood_zone_residents(lgu),
        map=im.impact_map(shapes, projects),
    )


@router.get("/{psgc}/flood-map", response_model=LguFloodMapResponse)
def flood_map(psgc: str, repo: Annotated[LguRepository, Depends(get_repository)]) -> LguFloodMapResponse:
    """Flood zones and located flood-control works for the interactive LGU map; Metro Manila only."""
    lgu = repo.get(psgc)
    shapes = repo.flood_map(psgc)
    if shapes is None:
        raise NotFoundError("The flood map is available for Metro Manila only for now.")
    projects = repo.impact_monitoring_projects(psgc)
    works = im.mapped_works(projects)
    return LguFloodMapResponse(
        psgc=psgc,
        name=lgu["name"],
        first_year=im.FIRST_YEAR,
        unmapped_projects=len(projects) - len(works),
        boundary=json.loads(shapes["boundary"]),
        flood=im.flood_zones(shapes),
        works=works,
    )
