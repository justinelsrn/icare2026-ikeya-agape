from typing import Any, Literal

from pydantic import BaseModel, Field

FloodZoneName = Literal["none", "low", "medium", "high"]


class FloodShape(BaseModel):
    level: int = Field(description="1 low, 2 medium, 3 high; each level covers the ones above it, so draw in order")
    label: str
    path: str = Field(description="SVG path data in map units")


class MapPoint(BaseModel):
    x: float
    y: float
    type: str


class ImpactMap(BaseModel):
    """Static print map of one LGU in SVG units (Web Mercator, north up)."""

    width: int
    height: int
    metres_per_unit: float
    bounds: tuple[float, float, float, float] = Field(description="West, south, east, north edges in degrees")
    boundary: str = Field(description="SVG path data of the LGU boundary")
    has_flood_map: bool = Field(description="False where NOAH has no 100-year flood map, which is not the same as no hazard")
    flood: list[FloodShape]
    points: list[MapPoint]


class ImpactProject(BaseModel):
    contract_id: str
    type: str
    program_year: int | None
    cost: float | None
    completed: str = Field(description="Completion date, YYYY-MM-DD")
    on_time_pct: float | None = Field(description="Typical on-time share for this type of work in `on_time_area`, not this contract's")
    on_time_area: str | None
    location_verified: bool = Field(description="False when the coordinates are missing or fall outside the LGU")
    flood_zone: FloodZoneName | None = Field(description="Modeled 100-year flood zone at the point; None when unknown")


class TypeCount(BaseModel):
    type: str
    count: int


class FloodZoneWorks(BaseModel):
    """All completed works in one modeled 100-year flood zone."""

    zone: FloodZoneName | None = Field(description="None when the location is not verified or the flood map does not reach it")
    count: int
    cost: float = Field(description="Total contract cost, pesos")
    types: list[TypeCount]


class ImpactMonitoringResponse(BaseModel):
    psgc: str
    name: str
    first_year: int = Field(description="Works completed from this year onward are counted")
    total_projects: int
    unmapped_projects: int = Field(description="Works left off the map because their location is not verified")
    projects: list[ImpactProject] = Field(description="The most recently completed works, newest first")
    works_by_flood_zone: list[FloodZoneWorks] | None = Field(
        description="Every work since `first_year`, highest flood zone first; None where the LGU has no flood map"
    )
    flood_zone_residents: int | None = Field(description="Residents in medium or high 100-year flood zones; Metro Manila only")
    map: ImpactMap | None


class FloodZoneShape(BaseModel):
    level: int = Field(description="1 low, 2 medium, 3 high; levels do not overlap")
    geometry: dict[str, Any] = Field(description="GeoJSON MultiPolygon, cut to the LGU boundary")


class MappedWork(BaseModel):
    """One completed work at a verified location."""

    contract_id: str
    type: str
    program_year: int | None
    cost: float | None
    completed: str = Field(description="Completion date, YYYY-MM-DD")
    flood_zone: FloodZoneName | None = Field(description="Modeled 100-year flood zone at the point; None when unknown")
    longitude: float
    latitude: float


class LguFloodMapResponse(BaseModel):
    """What the interactive LGU map shows. No contractor names (ethics rule: structural findings only)."""

    psgc: str
    name: str
    first_year: int = Field(description="Works completed from this year onward are included")
    unmapped_projects: int = Field(description="Works left off the map because their location is not verified")
    boundary: dict[str, Any] = Field(description="GeoJSON geometry of the LGU")
    flood: list[FloodZoneShape]
    works: list[MappedWork]
