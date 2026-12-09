"""Impact monitoring (advisory section 7): the LGU's completed DPWH flood-control works and where they sit on the flood map.

Location and contract facts only. Whether a work helped is for the LGU's planners to record; nothing here implies an
effect, and no contractor or per-contract delay is returned (ethics rule: structural findings only).
"""

import math
from collections.abc import Mapping
from typing import Any

import pandas as pd

from app.schemas.advise import TimelinessOut
from app.schemas.impact_monitoring import FloodShape, ImpactMap, ImpactProject, MapPoint

FIRST_YEAR = 2018  # matches the pipeline's cfg.FIRST_YEAR
PROJECTS_SHOWN = 15

FLOOD_LABELS = {1: "Low", 2: "Medium", 3: "High"}
FLOOD_ZONE_NAMES = {0: "none", 1: "low", 2: "medium", 3: "high"}


def recent_projects(projects: pd.DataFrame, timeliness: Mapping[str, TimelinessOut]) -> list[ImpactProject]:
    """The latest completed works; `projects` comes newest first from the pipeline."""
    rows = []
    for r in projects.head(PROJECTS_SHOWN).itertuples(index=False):
        typical = timeliness.get(r.intervention_type)
        rows.append(
            ImpactProject(
                contract_id=r.contract_id,
                type=r.intervention_type,
                program_year=None if pd.isna(r.program_year) else int(r.program_year),
                cost=None if pd.isna(r.cost) else float(r.cost),
                completed=r.completed,
                on_time_pct=typical.on_time_pct if typical else None,
                on_time_area=typical.area if typical else None,
                location_verified=bool(r.verified),
                flood_zone=None if pd.isna(r.flood_level) else FLOOD_ZONE_NAMES[int(r.flood_level)],
            )
        )
    return rows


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
