"""Build the tables behind the previous flood-control works section (advisory section 4): flood maps and project lists by LGU.

Usage (from backend/), after `python -m pipeline.build_hazard --layers flood100` and `python -m pipeline.run`:
    python -m pipeline.build_impact_monitoring                   # maps for Metro Manila, projects for every LGU
    python -m pipeline.build_impact_monitoring --region all      # maps for every LGU (slow, memory-hungry)

Outputs in backend/data/processed (committed, so a clone needs no raw hazard maps):
- impact_monitoring_maps.parquet      per LGU in the map region: boundary and modeled 100-year flood zones as SVG paths, ready to print
- impact_monitoring_projects.parquet  completed DPWH flood-control works since 2018, with the flood zone at each location

How it works:
1. Projects: each contract's LGU is the one its record names (BetterGov municipality, else the town in the contract
   title). Its point counts as verified only inside that LGU or within BORDER_BUFFER_M of it. A contract that names
   no LGU goes to the one its point falls in. Unverified ones stay in the list but carry no point or flood zone.
2. Maps: the flood100 pieces `build_hazard` cached are scaled to a MAP_SIZE grid per LGU, unioned and simplified.
   Zones are cumulative (low covers medium and high), so painting them in order shows the highest level on top.

Contractor names are never read (ethics rule: structural findings only).
"""

import argparse
import math
import re
import sys
import warnings
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
from pyproj import Transformer

from . import config as cfg
from .build_hazard import (
    AREA_CRS,
    CACHE_DIR,
    HAZARD_LAYERS,
    LEVELS,
    WEB_CRS,
    _robust,
    discover_sources,
    load_lgu_boundaries,
    read_pieces,
)
from .crosswalk import PsgcIndex
from .evidence import classify_contract
from .interventions import load_projects
from .names import normalize_name, normalize_province, province_candidates

FLOOD_LAYER = "flood100"
MAP_REGION = "PH13"  # region (adm1_pcode) whose LGUs get a map: Metro Manila
MAPS_PATH = cfg.OUTPUT_DIR / "impact_monitoring_maps.parquet"
PROJECTS_PATH = cfg.OUTPUT_DIR / "impact_monitoring_projects.parquet"

FLOOD_CONTROL_SECTOR = "Flood Control & Drainage"
PH_BOUNDS = (116.0, 4.0, 128.0, 22.0)  # lon/lat box of the Philippines
BORDER_BUFFER_M = 500  # rivers are often the border, and DPWH points are approximate

MAP_SIZE = 600         # the map's longer side, in SVG units; also the precision grid
MAP_MARGIN_SHARE = 0.02
MERGE_GRIDS = (1, 0.5, 0.2, 0.1)
SIMPLIFY_UNITS = 1.2   # below what is visible at print size
MIN_AREA_UNITS = 8     # smaller islands and holes are dropped


# ---------------------------------------------------------------- projects


class TownFinder:
    """The LGU a contract's own record names: BetterGov's municipality field, else a town in the contract title."""

    def __init__(self, lgus: pd.DataFrame) -> None:
        self.index = PsgcIndex.from_master(lgus)
        cities = lgus[lgus["name"].str.contains(r"\bCity\b", case=False)]
        self.cities = {k: p for k, p in zip(cities["name"].map(normalize_name), cities["psgc"])
                       if self.index.by_unique_name.get(k) == p}

    def from_municipality(self, municipality: object) -> str | None:
        """'CITY OF PASIG (METROPOLITAN MANILA)' -> PSGC."""
        if pd.isna(municipality):
            return None
        match = re.match(r"^(.*)\s\(((?:[^()]|\([^()]*\))*)\)$", municipality)
        if not match:
            return None
        province = match[2].replace("METROPOLITAN MANILA", "METRO MANILA")
        return self._in_province(match[1], province)

    def from_title(self, title: object, province: object) -> str | None:
        """The last comma-separated part of the title that is a town of the implementing office's province."""
        if pd.isna(title):
            return None
        own_province = None if pd.isna(province) else normalize_province(province)
        for part in reversed(str(title).upper().split(",")):
            # "..., LIPA CITY, BATANGAS" ends with the province, which can share its name with a town.
            if "CITY" not in part and normalize_province(part) == own_province:
                continue
            found = self._in_province(part, own_province) if own_province else None
            # City names are often the only place given, and the implementing office may be a region.
            found = found or (self.cities.get(normalize_name(part)) if "CITY" in part else None)
            if found:
                return found
        return None

    def _in_province(self, town: str, province: object) -> str | None:
        key = normalize_name(town)
        candidates = province_candidates(normalize_province(province))
        return next((p for c in candidates if (p := self.index.by_province_and_name.get((c, key)))), None)


def load_completed_works() -> pd.DataFrame:
    """Completed DPWH flood-control contracts since cfg.FIRST_YEAR, with BetterGov's work type where it has one."""
    dpwh = pd.read_parquet(
        cfg.DPWH_PATH,
        columns=["contract_id", "fiscal_year", "infra_sector", "status", "description", "province_norm", "budget_php",
                 "completion_date", "latitude", "longitude"],
    )
    dpwh["completed"] = pd.to_datetime(dpwh["completion_date"], errors="coerce")
    works = dpwh[
        (dpwh["infra_sector"] == FLOOD_CONTROL_SECTOR)
        & (dpwh["status"] == "Completed")
        & (dpwh["completed"].dt.year >= cfg.FIRST_YEAR)
    ]
    details = load_projects().drop_duplicates("contract_id")[["contract_id", "intervention_type", "municipality"]]
    works = works.merge(details, on="contract_id", how="left")
    works["intervention_type"] = works["intervention_type"].fillna(works["description"].map(classify_contract))
    return works


def place_works(works: pd.DataFrame, lgus: pd.DataFrame, boundaries: gpd.GeoDataFrame) -> pd.DataFrame:
    """Add `psgc`, `verified` (the point agrees with the LGU), `adm3_pcode` (the shape the point is in) and x/y in metres."""
    finder = TownFinder(lgus)
    named = [
        finder.from_municipality(municipality) or finder.from_title(title, province)
        for municipality, title, province in zip(works["municipality"], works["description"], works["province_norm"])
    ]
    lon, lat = works["longitude"], works["latitude"]
    in_bounds = (lon.between(PH_BOUNDS[0], PH_BOUNDS[2]) & lat.between(PH_BOUNDS[1], PH_BOUNDS[3])).to_numpy()
    points = gpd.GeoSeries(gpd.points_from_xy(lon.where(in_bounds), lat.where(in_bounds)), crs=WEB_CRS).to_crs(AREA_CRS)

    hits, shapes = boundaries.sindex.query(points[in_bounds], predicate="within")
    containing = pd.Series(None, index=range(len(works)), dtype=object)
    containing.iloc[np.flatnonzero(in_bounds)[hits]] = boundaries["adm3_pcode"].to_numpy()[shapes]

    psgc_of = lgus.dropna(subset=["boundary_pcode"]).set_index("boundary_pcode")["psgc"]
    point_psgc = containing.map(psgc_of)
    psgc = pd.Series(named, dtype=object).fillna(point_psgc)

    shape_of = boundaries.merge(lgus[["boundary_pcode", "psgc"]], left_on="adm3_pcode", right_on="boundary_pcode")
    home = psgc.map(shape_of.set_index("psgc")["geometry"])
    with np.errstate(invalid="ignore"):  # missing points and shapes compare as False
        near = shapely.dwithin(home.to_numpy(dtype=object), points.to_numpy(), BORDER_BUFFER_M)
    return works.assign(
        psgc=psgc.to_numpy(),
        verified=in_bounds & near & psgc.notna().to_numpy(),
        adm3_pcode=containing.to_numpy(),
        x=points.x.to_numpy(),
        y=points.y.to_numpy(),
    )


# ---------------------------------------------------------------- maps (one task per province, in parallel)


class MapFrame:
    """Scales UTM metres to the LGU's SVG units: Web Mercator, so a street basemap lines up; longer side MAP_SIZE."""

    _to_mercator = Transformer.from_crs(AREA_CRS, "EPSG:3857", always_xy=True)
    _to_lon_lat = Transformer.from_crs("EPSG:3857", WEB_CRS, always_xy=True)

    def __init__(self, boundary) -> None:
        x0, y0, x1, y1 = shapely.transform(boundary, self._mercator).bounds
        stretch = 1 / math.cos(math.radians(self._to_lon_lat.transform(x0, (y0 + y1) / 2)[1]))  # Mercator per ground metre
        margin = max(BORDER_BUFFER_M * stretch, MAP_MARGIN_SHARE * max(x1 - x0, y1 - y0))
        width, height = x1 - x0 + 2 * margin, y1 - y0 + 2 * margin
        self.left, self.top = x0 - margin, y1 + margin
        self.scale = MAP_SIZE / max(width, height)
        self.width, self.height = round(width * self.scale), round(height * self.scale)
        self.metres_per_unit = 1 / self.scale / stretch

    @classmethod
    def _mercator(cls, xy):
        return np.column_stack(cls._to_mercator.transform(xy[:, 0], xy[:, 1]))

    def bounds(self) -> dict[str, float]:
        """The map's edges in degrees."""
        west, north = self._to_lon_lat.transform(self.left, self.top)
        east, south = self._to_lon_lat.transform(self.left + self.width / self.scale, self.top - self.height / self.scale)
        return {"west": west, "south": south, "east": east, "north": north}

    def _units(self, xy):
        x, y = self._mercator(xy).T
        return np.column_stack(((x - self.left) * self.scale, (self.top - y) * self.scale))

    def shapes(self, geometries):
        return shapely.transform(geometries, self._units)


def _merge(geometries: list) -> shapely.Geometry:
    """Union snapped to whole SVG units, which also absorbs near-coincident edges between source maps. GEOS cannot
    always build rings on that grid, so finer ones are tried before build_hazard's slower fallbacks."""
    for grid in MERGE_GRIDS:
        try:
            return shapely.MultiPolygon(_polygons(shapely.union_all(geometries, grid_size=grid)))
        except shapely.errors.GEOSException:
            pass
    return _robust(shapely.union_all, np.array(geometries, dtype=object))


def _polygons(geometry) -> list[shapely.Polygon]:
    parts = shapely.get_parts(shapely.get_parts(geometry))
    return [p for p in parts if p.geom_type == "Polygon" and not p.is_empty]


def svg_path(geometry) -> str:
    """Compact SVG path (whole units, relative moves), without the islands and holes too small to see."""
    rings = []
    for polygon in _polygons(shapely.simplify(geometry, SIMPLIFY_UNITS)):
        if polygon.area >= MIN_AREA_UNITS:
            rings.append(polygon.exterior)
            rings += [hole for hole in polygon.interiors if shapely.Polygon(hole).area >= MIN_AREA_UNITS]
    path = []
    for ring in rings:
        xy = np.rint(shapely.get_coordinates(ring)[:-1]).astype(int)
        steps = " ".join(f"{dx} {dy}" for dx, dy in np.diff(xy, axis=0))
        path.append(f"M{xy[0][0]} {xy[0][1]}l{steps}z".replace(" -", "-"))
    return "".join(path)


def draw_map(boundary, pieces: gpd.GeoDataFrame) -> dict:
    """One LGU's map row. `has_flood_map` is False when NOAH's 100-year maps do not reach the LGU."""
    frame = MapFrame(boundary)
    row = {
        "width": frame.width,
        "height": frame.height,
        "metres_per_unit": frame.metres_per_unit,
        **frame.bounds(),
        "boundary": svg_path(_merge([frame.shapes(boundary)])),
        "has_flood_map": len(pieces) > 0,
    }
    shapes, levels = frame.shapes(pieces.geometry.to_numpy()), pieces["level"].to_numpy()
    zone = None
    for level in sorted(LEVELS, reverse=True):
        parts = list(shapes[levels == level])
        zone = _merge(parts + ([zone] if zone is not None else [])) if parts else zone
        row[f"flood_{level}"] = svg_path(zone) if zone is not None else ""
    return row


def build_province(paths: list[Path], boundaries: gpd.GeoDataFrame, works: pd.DataFrame) -> tuple[list[dict], list[tuple]]:
    """Map rows for one province's LGUs, and (contract_id, flood level) for the project points inside them."""
    warnings.filterwarnings("ignore")
    pieces = read_pieces(paths, boundaries["adm3_pcode"].tolist())
    maps, zones = [], []
    for adm3, boundary in zip(boundaries["adm3_pcode"], boundaries.geometry):
        own = pieces[pieces["adm3_pcode"] == adm3]
        maps.append({"adm3_pcode": adm3, **draw_map(boundary, own)})
        here = works[works["adm3_pcode"] == adm3]
        if len(here) and len(own):
            levels = np.zeros(len(here), dtype=int)
            hit, piece = shapely.STRtree(own.geometry.to_numpy()).query(
                shapely.points(here["x"], here["y"]), predicate="intersects"
            )
            np.maximum.at(levels, hit, own["level"].to_numpy()[piece])
            zones += zip(here["contract_id"], levels)
    return maps, zones


def flood_piece_files() -> dict[Path, set[str]]:
    """Cached flood pieces -> the LGUs each covers. Reads what build_hazard left; never rebuilds it."""
    files = [CACHE_DIR / f"{FLOOD_LAYER}_{s.cache_key}.parquet" for s in discover_sources(HAZARD_LAYERS[FLOOD_LAYER])]
    missing = [f for f in files if not f.exists()]
    if missing or not files:
        sys.exit(f"{len(missing) or 'All'} flood pieces are not cached; run `python -m pipeline.build_hazard --layers {FLOOD_LAYER}` first.")
    return {f: set(pd.read_parquet(f, columns=["adm3_pcode"])["adm3_pcode"].unique()) for f in files}


def build_maps(boundaries: gpd.GeoDataFrame, works: pd.DataFrame, workers: int) -> tuple[pd.DataFrame, dict[str, int]]:
    files = flood_piece_files()
    maps, zones = [], {}
    with ProcessPoolExecutor(max_workers=workers) as pool:
        tasks = {}
        for name, province in sorted(boundaries.groupby("adm2_name"), key=lambda item: -len(item[1])):
            codes = set(province["adm3_pcode"])
            paths = [f for f, covered in files.items() if covered & codes]
            own_works = works.loc[works["adm3_pcode"].isin(codes), ["contract_id", "adm3_pcode", "x", "y"]]
            tasks[pool.submit(build_province, paths, province[["adm3_pcode", "geometry"]], own_works)] = name
        for done, task in enumerate(as_completed(tasks), start=1):
            try:
                province_maps, province_zones = task.result()
            except Exception as exc:  # one province should not sink the run
                print(f"  ! {tasks[task]} skipped, its LGUs have no map: {type(exc).__name__}: {exc}", flush=True)
                continue
            maps += province_maps
            zones.update(province_zones)
            print(f"  {done}/{len(tasks)} {tasks[task]}", flush=True)
    return pd.DataFrame(maps), zones


# ---------------------------------------------------------------- main


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--region", default=MAP_REGION, help="region to map, e.g. PH13 for Metro Manila, or `all`")
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()

    lgus = pd.read_parquet(cfg.OUTPUT_DIR / "lgus.parquet", columns=["psgc", "name", "province", "boundary_pcode"])
    boundaries = load_lgu_boundaries()

    print("Projects")
    works = place_works(load_completed_works(), lgus, boundaries)
    print(f"  {len(works):,} completed works since {cfg.FIRST_YEAR}; {works['psgc'].isna().sum():,} could not be tied to an LGU")

    print("Maps")
    mapped = boundaries if args.region == "all" else boundaries[boundaries["adm1_pcode"] == args.region]
    if mapped.empty:
        sys.exit(f"No LGUs in region {args.region}.")
    maps, zones = build_maps(mapped, works, args.workers)
    maps = maps.merge(lgus[["boundary_pcode", "psgc"]], left_on="adm3_pcode", right_on="boundary_pcode")
    maps = maps.drop(columns=["adm3_pcode", "boundary_pcode"]).sort_values("psgc")
    maps.to_parquet(MAPS_PATH, index=False, compression="zstd")

    works = works.dropna(subset=["psgc"])
    works = works.assign(
        flood_level=works["contract_id"].map(zones).where(works["verified"]).astype("Int8"),
        longitude=works["longitude"].where(works["verified"]).round(5),
        latitude=works["latitude"].where(works["verified"]).round(5),
        completed=works["completed"].dt.strftime("%Y-%m-%d"),
    ).rename(columns={"fiscal_year": "program_year", "budget_php": "cost"})
    columns = ["psgc", "contract_id", "intervention_type", "program_year", "cost", "completed", "verified", "flood_level",
               "longitude", "latitude"]
    works[columns].sort_values(["psgc", "completed", "contract_id"], ascending=[True, False, True]).to_parquet(
        PROJECTS_PATH, index=False, compression="zstd"
    )

    print("Summary")
    print(f"  {MAPS_PATH.name}: {len(maps):,} LGUs, {(~maps['has_flood_map']).sum()} without a flood map, {MAPS_PATH.stat().st_size / 1e6:.1f} MB")
    print(f"  {PROJECTS_PATH.name}: {len(works):,} works, {(~works['verified']).sum():,} with an unverified location, {PROJECTS_PATH.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
