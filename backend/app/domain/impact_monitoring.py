"""Previous flood-control works (advisory section 4): the LGU's completed DPWH flood-control works and where they sit on the flood map.

Location and contract facts only. Nothing here implies that a work helped, and no contractor or per-contract delay is
returned (ethics rule: structural findings only).
"""

import json
import math
from collections.abc import Mapping
from typing import Any

import pandas as pd

from app.schemas.advise import TimelinessOut
from app.schemas.impact_monitoring import (
    FloodShape,
    FloodZoneShape,
    FloodZoneWorks,
    ImpactMap,
    ImpactProject,
    MapPoint,
    MappedWork,
    TypeCount,
)

FIRST_YEAR = 2018  # matches the pipeline's cfg.FIRST_YEAR
PROJECTS_SHOWN = 15

FLOOD_LABELS = {1: "Low", 2: "Medium", 3: "High"}
FLOOD_ZONE_NAMES = {0: "none", 1: "low", 2: "medium", 3: "high"}


def _contract_facts(r: Any) -> dict[str, Any]:
    """The fields every listing of a work shows."""
    return {
        "contract_id": r.contract_id,
        "type": r.intervention_type,
        "program_year": None if pd.isna(r.program_year) else int(r.program_year),
        "cost": None if pd.isna(r.cost) else float(r.cost),
        "completed": r.completed,
        "flood_zone": None if pd.isna(r.flood_level) else FLOOD_ZONE_NAMES[int(r.flood_level)],
    }


def recent_projects(projects: pd.DataFrame, timeliness: Mapping[str, TimelinessOut]) -> list[ImpactProject]:
    """The latest completed works; `projects` comes newest first from the pipeline."""
    rows = []
    for r in projects.head(PROJECTS_SHOWN).itertuples(index=False):
        typical = timeliness.get(r.intervention_type)
        rows.append(
            ImpactProject(
                **_contract_facts(r),
                on_time_pct=typical.on_time_pct if typical else None,
                on_time_area=typical.area if typical else None,
                location_verified=bool(r.verified),
            )
        )
    return rows


def works_by_flood_zone(shapes: Mapping[str, Any] | None, projects: pd.DataFrame) -> list[FloodZoneWorks] | None:
    """All works grouped by modeled flood zone, highest first, then those with no known zone (if any)."""
    if shapes is None or not shapes["has_flood_map"]:
        return None
    groups = [(zone, projects[projects["flood_level"] == level]) for level, zone in sorted(FLOOD_ZONE_NAMES.items(), reverse=True)]
    unknown = projects[projects["flood_level"].isna()]
    if len(unknown):
        groups.append((None, unknown))
    return [
        FloodZoneWorks(
            zone=zone,
            count=len(works),
            cost=float(works["cost"].sum()),
            types=[TypeCount(type=kind, count=int(n)) for kind, n in works["intervention_type"].value_counts().items()],
        )
        for zone, works in groups
    ]


def _mercator_y(latitude: float) -> float:
    return math.asinh(math.tan(math.radians(latitude)))


def _map_point(shapes: Mapping[str, Any], longitude: float, latitude: float, kind: str) -> MapPoint:
    west, south, east, north = (shapes[edge] for edge in ("west", "south", "east", "north"))
    top, bottom = _mercator_y(north), _mercator_y(south)
    return MapPoint(
        x=round((longitude - west) / (east - west) * shapes["width"], 1),
        y=round((top - _mercator_y(latitude)) / (top - bottom) * shapes["height"], 1),
        type=kind,
    )


def impact_map(shapes: Mapping[str, Any] | None, projects: pd.DataFrame) -> ImpactMap | None:
    """The LGU's map with every verified work on it; None when the LGU has no shape."""
    if shapes is None:
        return None
    return ImpactMap(
        width=shapes["width"],
        height=shapes["height"],
        metres_per_unit=shapes["metres_per_unit"],
        bounds=tuple(shapes[edge] for edge in ("west", "south", "east", "north")),
        boundary=shapes["boundary"],
        has_flood_map=shapes["has_flood_map"],
        flood=[
            FloodShape(level=level, label=label, path=shapes[f"flood_{level}"])
            for level, label in FLOOD_LABELS.items()
        ],
        points=[
            _map_point(shapes, r.longitude, r.latitude, r.intervention_type)
            for r in projects[projects["verified"]].itertuples(index=False)
        ],
    )


def mapped_works(projects: pd.DataFrame) -> list[MappedWork]:
    """Every work with a verified location."""
    return [
        MappedWork(**_contract_facts(r), longitude=r.longitude, latitude=r.latitude)
        for r in projects[projects["verified"]].itertuples(index=False)
    ]


def flood_zones(shapes: Mapping[str, Any]) -> list[FloodZoneShape]:
    return [FloodZoneShape(level=level, geometry=json.loads(shapes[f"flood_{level}"])) for level in FLOOD_LABELS]
