"""Choropleth values and the boundary file."""

import hashlib
import json
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query, Response
from fastapi.responses import FileResponse

from app.core import policy
from app.domain.map_metrics import METRICS, class_counts, class_ranges, listed_metrics, metric_values, regional_classes
from app.schemas.map import MapMetricResponse, MetricInfo
from app.domain.project_points import project_feature_collection
from app.services.errors import NotFoundError
from app.services.repository import LguRepository, get_repository

router = APIRouter(prefix="/map", tags=["map"])
Repo = Annotated[LguRepository, Depends(get_repository)]
BOUNDARIES_FILE = "boundaries.topojson"


@router.get("/metrics", response_model=list[MetricInfo])
def list_metrics(repo: Repo) -> list[MetricInfo]:
    """Metric switcher options."""
    return [m.info(repo.finance_years) for m in listed_metrics()]


@router.get("/metrics/{metric}", response_model=MapMetricResponse)
def map_metric(
    repo: Repo,
    metric: str,
    year: Annotated[int | None, Query(ge=2018, le=policy.LATEST_YEAR, description="Finance metrics only")] = None,
) -> MapMetricResponse:
    """One value and 1-5 class per LGU, joined to the boundaries by `psgc` on the client."""
    spec = METRICS.get(metric)
    if spec is None:
        raise NotFoundError(f"Unknown metric '{metric}'. Options: {', '.join(METRICS)}.")
    used_year = (year or repo.latest_year) if spec.yearly else None
    frame = repo.finance_year(used_year) if used_year else repo.lgus
    if frame.empty:
        raise NotFoundError(f"No {spec.label.lower()} data for {used_year}.")
    values = metric_values(spec, frame)
    return MapMetricResponse(
        metric=spec.info(repo.finance_years),
        year=used_year,
        class_counts=class_counts(values, len(repo.lgus)),
        class_ranges=class_ranges(spec, values),
        values=values,
        regional_classes=regional_classes(spec, frame),
    )


@router.get("/boundaries", response_class=FileResponse)
def boundaries(repo: Repo) -> FileResponse:
    """Simplified municipal boundaries (TopoJSON, ~2.5 MB), keyed by PSGC. Static, so cache for a day."""
    return FileResponse(
        repo.store.file(BOUNDARIES_FILE),
        media_type="application/json",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@router.get("/projects")
def projects(repo: Repo, if_none_match: Annotated[str | None, Header()] = None) -> Response:
    """Located flood-control projects as GeoJSON points (contract ID, type, DPWH work type, program year, cost,
    completion date, PSGC).

    No contractor names and no per-project delay (ethics rule: structural findings only). The client filters by
    the map year. Browsers revalidate on every load (ETag), so a new field shows up without waiting out a cache.
    """
    body = json.dumps(project_feature_collection(repo.all_projects()), separators=(",", ":")).encode()
    etag = f'"{hashlib.sha1(body).hexdigest()[:16]}"'
    headers = {"Cache-Control": "no-cache", "ETag": etag}
    if if_none_match == etag:
        return Response(status_code=304, headers=headers)
    return Response(body, media_type="application/json", headers=headers)
