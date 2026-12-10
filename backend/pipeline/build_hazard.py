"""Reduce the raw NOAH hazard maps in hazard/ (province zips, ~24 GB) to small per-LGU tables that are committed.

Usage (from backend/):
    python -m pipeline.build_hazard                   # all layers, all provinces; hours on first run
    python -m pipeline.build_hazard --layers flood5 flood25 flood100           # floods only, nationwide
    python -m pipeline.build_hazard --layers landslide ssa4 --region PH13 --skip-exposure   # one region only
    python -m pipeline.build_hazard --workers 4       # fewer processes if memory is tight
Each run rewrites only the layers and LGUs it built; the rest of hazard_by_lgu.csv is kept.

Outputs in backend/data/processed:
- hazard_by_lgu.csv        every city/municipality: land area (km2) and share (%) in each hazard level, per layer
- hazard_by_lgu_ncr.csv    NCR subset of the above (read by `pipeline.run`)
- exposure_ncr.csv         NCR only: Meta 2020 population in each flood level, per return period
- hazard_overlay_*.geojson NCR only: hazard levels dissolved, simplified, EPSG:4326, 5-decimal coordinates

How it works:
1. Pieces (parallel, one task per shapefile): read a province map, repair each polygon part, cut it by
   municipal boundaries and cache the pieces as GeoParquet under hazard/.build_cache (reused while the zip
   is unchanged).
2. Areas (parallel, one task per province of LGUs): per LGU and level, union the pieces of every map that
   covers it, so overlapping or duplicate province maps are not double-counted; where maps disagree the
   higher level wins. Areas are measured in UTM 51N (EPSG:32651).
"""

import argparse
import hashlib
import os
import sys
import time
import warnings
import zipfile
from concurrent.futures import FIRST_COMPLETED, ProcessPoolExecutor, wait
from dataclasses import dataclass
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.csv as pacsv
import pyogrio
import shapely

from . import config as cfg

AREA_CRS = "EPSG:32651"  # UTM 51N: metres, for areas and simplification
WEB_CRS = "EPSG:4326"
NCR_REGION_PCODE = "PH13"
LEVELS = (1, 2, 3)  # low, medium, high in every NOAH layer
LEVEL_LABELS = {1: "Low", 2: "Medium", 3: "High"}

CACHE_DIR = cfg.HAZARD_DIR / ".build_cache"
# Running tasks may hold at most this many bytes of zipped input at once (~6x that in RAM while repairing).
MEMORY_BUDGET_ZIPPED_BYTES = 2_000_000_000

SIMPLIFY_TOLERANCE_M = 25  # overlay only; tables use the full-resolution polygons
TILE_SIZE_M = 4_000       # grid used to cut municipal boundaries into cheap-to-intersect tiles
SNAP_GRIDS_M = (0.01, 0.1, 1.0)  # precision grids, tried in turn, for the rare set operation GEOS cannot do at full precision
MIN_PART_AREA_M2 = 2_500   # overlay only: drop slivers smaller than ~50 m x 50 m
COORDINATE_DECIMALS = 5    # ~1 m


@dataclass(frozen=True)
class HazardLayer:
    folder: str       # under hazard/; every shapefile in it (zipped or not) is one province map
    level_field: str


# Keys prefix the output columns, e.g. flood100_c3_pct.
HAZARD_LAYERS = {
    "flood5": HazardLayer("Flood/5yr", "Var"),
    "flood25": HazardLayer("Flood/25yr", "Var"),
    "flood100": HazardLayer("Flood/100yr", "Var"),
    "landslide": HazardLayer("Landslide/LandslideHazards", "LH"),
    **{f"ssa{n}": HazardLayer(f"Storm Surge/StormSurgeAdvisory{n}", "HAZ") for n in range(1, 5)},
}

# Flood return periods for exposure; the short keys keep the legacy column names (f100_pop_c3, ...).
EXPOSURE_LAYERS = {"flood5": "f5", "flood25": "f25", "flood100": "f100"}

# One NCR overlay per hazard type the app advises on; storm surge uses the worst advisory (SSA 4).
OVERLAY_LAYERS = {"flood100": "flood100", "landslide": "landslide", "ssa4": "storm_surge"}

# Meta High Resolution Population Density 2020 (HDX), one ~30 m point grid per zipped CSV.
POPULATION_FILES = {
    "pop": "Population/phl_general_2020_csv.zip",
    "eld": "Population/phl_elderly_60_plus_2020_csv.zip",
    "kid": "Population/phl_children_under_five_2020_csv.zip",
}


# ---------------------------------------------------------------- inputs


@dataclass(frozen=True)
class MapSource:
    """One province shapefile, possibly inside a zip."""

    gdal_path: str  # what pyogrio opens, e.g. /vsizip/C:/.../Leyte.zip/SouthernLeyte_StormSurge_SSA1.shp
    label: str      # readable name for logs, e.g. Leyte.zip/SouthernLeyte_StormSurge_SSA1.shp
    file: Path      # the zip or .shp on disk, for size and cache invalidation

    @property
    def cache_key(self) -> str:
        stat = self.file.stat()
        return hashlib.sha1(f"{self.gdal_path}|{stat.st_size}|{stat.st_mtime_ns}".encode()).hexdigest()[:16]


def discover_sources(layer: HazardLayer) -> list[MapSource]:
    """Every shapefile under the layer folder: inside zips, plus loose ones not also present in a zip."""
    folder = cfg.HAZARD_DIR / layer.folder
    sources, zipped_names = [], set()
    for archive in sorted(folder.rglob("*.zip")):
        try:
            with zipfile.ZipFile(archive) as zf:
                members = [m for m in zf.namelist() if m.lower().endswith(".shp")]
        except zipfile.BadZipFile:
            print(f"  ! skipped unreadable zip {archive.relative_to(cfg.HAZARD_DIR)}")
            continue
        if not members:
            print(f"  ! skipped zip with no shapefile {archive.relative_to(cfg.HAZARD_DIR)}")
        for member in members:
            zipped_names.add(Path(member).name.lower())
            sources.append(
                MapSource(f"/vsizip/{archive.resolve().as_posix()}/{member}", f"{archive.name}/{member}", archive)
            )
    for shapefile in sorted(folder.rglob("*.shp")):
        if shapefile.name.lower() not in zipped_names:  # extracted copies of a zip are skipped
            sources.append(MapSource(str(shapefile), shapefile.name, shapefile))
    return sources


def sources_overlapping(sources: list[MapSource], area: gpd.GeoDataFrame) -> list[MapSource]:
    """Only the maps whose extent overlaps `area` (cheap: reads shapefile headers, not geometry)."""
    min_x, min_y, max_x, max_y = area.to_crs(WEB_CRS).total_bounds
    kept = []
    for source in sources:
        x0, y0, x1, y1 = pyogrio.read_info(source.gdal_path)["total_bounds"]
        if x0 <= max_x and x1 >= min_x and y0 <= max_y and y1 >= min_y:
            kept.append(source)
    return kept


def load_lgu_boundaries() -> gpd.GeoDataFrame:
    """Cities/municipalities from the COD-AB admin-3 file the app's map is built from, in metres."""
    if not cfg.ADM3_SHAPEFILE.exists():
        sys.exit(f"Municipal boundaries are missing: {cfg.ADM3_SHAPEFILE} (see backend/pipeline/README.md)")
    lgus = gpd.read_file(
        cfg.ADM3_SHAPEFILE, columns=["adm3_pcode", "adm3_name", "adm2_pcode", "adm2_name", "adm1_pcode"]
    ).to_crs(AREA_CRS)
    lgus["geometry"] = lgus.make_valid()
    lgus["area_m2"] = lgus.area
    return lgus.sort_values("adm3_pcode").reset_index(drop=True)


def _polygon_parts(geometries: np.ndarray) -> np.ndarray:
    """Flatten to single polygons, dropping the points and lines make_valid or intersection can leave."""
    parts = shapely.get_parts(geometries)
    return parts[shapely.get_type_id(parts) == shapely.GeometryType.POLYGON]


# ---------------------------------------------------------------- step 1: pieces per province map

_worker_lgus: gpd.GeoDataFrame | None = None


def build_lgu_tiles(lgus: gpd.GeoDataFrame) -> Path:
    """Municipal boundaries cut into a grid (cached). Detailed coastlines make whole-LGU intersections slow;
    small tiles keep every intersection cheap, and pieces still carry their LGU code."""
    stat = cfg.ADM3_SHAPEFILE.stat()
    path = CACHE_DIR / f"lgu_tiles_{TILE_SIZE_M}m_{stat.st_size}_{stat.st_mtime_ns}.parquet"
    if path.exists():
        return path
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    min_x, min_y, max_x, max_y = lgus.total_bounds
    xs, ys = np.arange(min_x, max_x, TILE_SIZE_M), np.arange(min_y, max_y, TILE_SIZE_M)
    x, y = (a.ravel() for a in np.meshgrid(xs, ys))
    grid = gpd.GeoDataFrame(geometry=shapely.box(x, y, x + TILE_SIZE_M, y + TILE_SIZE_M), crs=AREA_CRS)
    pairs = gpd.sjoin(grid, lgus[["adm3_pcode", "geometry"]], predicate="intersects")
    tiles = shapely.intersection(lgus.geometry.values[pairs["index_right"].to_numpy()], pairs.geometry.values)
    tiles = gpd.GeoDataFrame({"adm3_pcode": pairs["adm3_pcode"].to_numpy()}, geometry=tiles, crs=AREA_CRS)
    tiles = tiles[shapely.area(tiles.geometry.values) > 0]
    tiles.to_parquet(path, index=False)
    return path


_worker_tiles: gpd.GeoDataFrame | None = None


def _init_worker(tiles_path: Path) -> None:
    global _worker_tiles
    warnings.filterwarnings("ignore")
    _worker_tiles = gpd.read_parquet(tiles_path).reset_index(drop=True)
    shapely.prepare(_worker_tiles.geometry.values)


def extract_pieces(source: MapSource, level_field: str, output: Path) -> dict:
    """Cut one province map into (adm3_pcode, level, polygon) pieces and write them to `output`."""
    started = time.time()
    layer = gpd.read_file(source.gdal_path, columns=[level_field]).to_crs(AREA_CRS)
    levels = pd.to_numeric(layer[level_field], errors="coerce")
    other_values = sorted(levels[~levels.isin(LEVELS)].dropna().unique().tolist())
    layer = layer[levels.isin(LEVELS)].assign(level=levels.astype("Int64"))

    # Source features are multipolygons of up to ~100k parts; repairing part by part is far faster than whole.
    parts = layer[["level", "geometry"]].explode(index_parts=False)
    repaired = shapely.make_valid(shapely.force_2d(parts.geometry.values))
    counts = shapely.get_num_geometries(repaired)
    parts = gpd.GeoDataFrame(
        {"level": np.repeat(parts["level"].to_numpy(), counts)}, geometry=shapely.get_parts(repaired), crs=AREA_CRS
    )
    parts = parts[shapely.get_type_id(parts.geometry.values) == shapely.GeometryType.POLYGON]

    # Cut by the LGU tiles; a part entirely inside a tile is kept as is.
    pairs = gpd.sjoin(parts, _worker_tiles, predicate="intersects", how="inner")
    tile_shapes = _worker_tiles.geometry.values[pairs["index_right"].to_numpy()]
    cut = np.asarray(pairs.geometry.values).copy()
    crossing = ~shapely.contains_properly(tile_shapes, cut)
    cut[crossing] = shapely.intersection(cut[crossing], tile_shapes[crossing])
    pieces = gpd.GeoDataFrame(
        {"adm3_pcode": pairs["adm3_pcode"].to_numpy(), "level": pairs["level"].to_numpy(dtype="int8")},
        geometry=cut,
        crs=AREA_CRS,
    )
    pieces = pieces[shapely.area(pieces.geometry.values) > 0]
    pieces.to_parquet(output, index=False)
    return {
        "lgus": sorted(pieces["adm3_pcode"].unique()),
        "other_values": other_values,
        "seconds": round(time.time() - started),
    }


def build_piece_cache(key: str, sources: list[MapSource], workers: int, tiles: Path) -> dict[MapSource, dict]:
    """Run extract_pieces for every source of a layer (cached), largest first, within the memory budget."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    level_field = HAZARD_LAYERS[key].level_field
    results, todo = {}, []
    for source in sources:
        cached = CACHE_DIR / f"{key}_{source.cache_key}.parquet"
        if cached.exists():
            lgus = pd.read_parquet(cached, columns=["adm3_pcode"])["adm3_pcode"].unique()
            results[source] = {"path": cached, "lgus": sorted(lgus), "other_values": []}
        else:
            todo.append((source, cached))
    print(f"  {key}: {len(sources)} maps, {len(results)} cached, {len(todo)} to process")
    todo.sort(key=lambda item: item[0].file.stat().st_size, reverse=True)

    with ProcessPoolExecutor(max_workers=workers, initializer=_init_worker, initargs=(tiles,)) as pool:
        running: dict = {}
        while todo or running:
            budget_used = sum(source.file.stat().st_size for source, _ in running.values())
            # Start the largest task that fits; always allow one so a single huge map still runs alone.
            fitting = [i for i, (s, _) in enumerate(todo) if budget_used + s.file.stat().st_size
                       <= MEMORY_BUDGET_ZIPPED_BYTES or not running]
            if fitting and len(running) < workers:
                source, cached = todo.pop(fitting[0])
                future = pool.submit(extract_pieces, source, level_field, cached)
                running[future] = (source, cached)
                continue
            done, _ = wait(running, return_when=FIRST_COMPLETED)
            for future in done:
                source, cached = running.pop(future)
                try:
                    outcome = future.result()
                except Exception as exc:  # one bad map should not sink a multi-hour run
                    print(f"    ! {source.label}: {type(exc).__name__}: {exc}")
                    continue
                results[source] = {"path": cached, **outcome}
                note = f", ignored level values {outcome['other_values']}" if outcome["other_values"] else ""
                print(f"    {source.label}: {len(outcome['lgus'])} LGUs, {outcome['seconds']}s{note}")
    return results


# ---------------------------------------------------------------- step 2: resolve levels per LGU


# Set operations that needed the last-resort fallback in this worker, as "level <n> <operation>" per LGU.
_FALLBACKS: list[str] = []
GEOS_ERRORS = (shapely.errors.GEOSException, ValueError)


def _robust(operation, *geometries, label: str = ""):
    """Run a shapely set operation that cannot fail on bad geometry (near-coincident vertices from different maps,
    degenerate zero-length edges). Each fallback changes areas by far less than they are rounded to:
    (1) as is; (2) polygon-only inputs on a 1 cm, 10 cm, then 1 m precision grid; (3) inputs snapped to those grids
    and repaired first; (4) inputs repaired with buffer(0), on a 1 m grid; (5) part by part (see `_last_resort`)."""
    try:
        return operation(*geometries)
    except GEOS_ERRORS:
        pass
    cleaned = [_polygonal(g) for g in geometries]  # precision overlay refuses stray lines/points from cutting
    for grid in SNAP_GRIDS_M:
        try:
            return operation(*cleaned, grid_size=grid)
        except GEOS_ERRORS:
            pass
    for grid in SNAP_GRIDS_M:
        try:
            return operation(*[_polygonal(shapely.set_precision(g, grid)) for g in cleaned])
        except GEOS_ERRORS:
            pass
    buffered = [_polygonal(shapely.buffer(g, 0)) for g in cleaned]
    try:
        return operation(*buffered, grid_size=SNAP_GRIDS_M[-1])
    except GEOS_ERRORS:
        pass
    _FALLBACKS.append(f"{label} {operation.__name__}".strip())
    return _last_resort(operation, buffered)


def _last_resort(operation, geometries):
    """Part by part, dropping any part GEOS still cannot process, so a level's area is never overstated:
    a difference keeps only the parts it could subtract the higher level from (no double counting with the
    higher level), and a union keeps only the parts it could merge (no overlap counted twice)."""
    grid = SNAP_GRIDS_M[-1]
    if operation is shapely.difference:
        area, higher = geometries
        kept = []
        for part in shapely.get_parts(area):
            try:
                kept.append(shapely.difference(part, higher, grid_size=grid))
            except GEOS_ERRORS:
                pass
        return _polygonal(shapely.geometrycollections(kept)) if kept else shapely.Polygon()
    merged = shapely.Polygon()
    for geometry in geometries:
        for part in shapely.get_parts(geometry):
            try:
                merged = shapely.union(merged, part, grid_size=grid)
            except GEOS_ERRORS:
                pass
    return _polygonal(merged)


def _polygonal(geometry):
    """Polygon-only, valid version of a geometry or array of geometries."""
    if isinstance(geometry, np.ndarray):
        return np.array([_polygonal(g) for g in geometry], dtype=object)
    parts = shapely.get_parts(shapely.get_parts(shapely.make_valid(geometry)))  # collections can nest multipolygons
    polygons = parts[shapely.get_type_id(parts) == shapely.GeometryType.POLYGON]
    return shapely.multipolygons(polygons) if len(polygons) else shapely.Polygon()


def resolve_levels(pieces: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """One polygon per (adm3_pcode, level): union of all maps' pieces, minus the area of any higher level."""
    rows = []
    for adm3, group in pieces.groupby("adm3_pcode", sort=True):
        higher = None
        for level in sorted(LEVELS, reverse=True):
            parts = group.geometry.values[group["level"].to_numpy() == level]
            if len(parts) == 0:
                continue
            label = f"{adm3} level {level}"
            area = _robust(shapely.union_all, parts, label=label)
            if higher is not None:
                area = _robust(shapely.difference, area, higher, label=label)
            higher = area if higher is None else _robust(shapely.union, higher, area, label=label)
            if not area.is_empty:
                rows.append((adm3, level, area))
    return gpd.GeoDataFrame(rows, columns=["adm3_pcode", "level", "geometry"], geometry="geometry", crs=AREA_CRS)


def read_pieces(paths: list[Path], adm3_codes: list[str]) -> gpd.GeoDataFrame:
    frames = [gpd.read_parquet(p, filters=[("adm3_pcode", "in", adm3_codes)]) for p in paths]
    frames = [f for f in frames if len(f)]
    if not frames:
        return gpd.GeoDataFrame({"adm3_pcode": [], "level": []}, geometry=[], crs=AREA_CRS)
    return pd.concat(frames, ignore_index=True)


def _level_areas(paths: list[Path], adm3_codes: list[str], cached: Path) -> pd.DataFrame:
    """Level areas for one province of LGUs, cached so a failure elsewhere never repeats this work."""
    if cached.exists():
        return pd.read_parquet(cached)
    warnings.filterwarnings("ignore")
    _FALLBACKS.clear()
    resolved = resolve_levels(read_pieces(paths, adm3_codes))
    areas = pd.DataFrame({"adm3_pcode": resolved["adm3_pcode"], "level": resolved["level"], "m2": resolved.area})
    # Kept with the areas (and their cache), so the run summary lists them even when read back from cache.
    areas["fallback"] = "; ".join(_FALLBACKS) if _FALLBACKS else None
    areas.to_parquet(cached, index=False)
    return areas


def _stop_pool(pool: ProcessPoolExecutor) -> None:
    """Shut a pool down now: cancel queued tasks and terminate the workers (a running GEOS call cannot be
    interrupted otherwise, and Ctrl+C would hang waiting for it). Finished provinces are already cached."""
    processes = list((pool._processes or {}).values())  # noqa: SLF001 (no public way to kill workers)
    pool.shutdown(wait=False, cancel_futures=True)
    for process in processes:
        process.terminate()


def _merge_provinces(tasks: list[tuple], workers: int, timeout_s: float | None) -> tuple[list, list[str]]:
    """Run `_level_areas` per province with progress output; returns the frames and the provinces skipped for
    running longer than `timeout_s` (their LGUs stay as they were in the table and can be rerun later)."""
    frames, skipped = [], []
    cached = [t for t in tasks if t[2].exists()]
    for paths, codes, path, name in cached:
        frames.append(_level_areas(paths, codes, path))
    todo = [t for t in tasks if not t[2].exists()]
    print(f"    merging levels: {len(cached)} of {len(tasks)} provinces cached, {len(todo)} to merge")
    if not todo:
        return frames, skipped
    pool = ProcessPoolExecutor(max_workers=workers)
    try:
        futures = {pool.submit(_level_areas, paths, codes, path): (name, len(codes)) for paths, codes, path, name in todo}
        began, started_at, last_status = time.time(), {}, time.time()
        pending = set(futures)
        while pending:
            done, pending = wait(pending, timeout=10, return_when=FIRST_COMPLETED)
            now = time.time()
            for future in pending:
                if future.running():
                    started_at.setdefault(future, now)
            for future in done:
                name, n = futures[future]
                frames.append(future.result())
                seconds = round(now - started_at.get(future, began))
                print(f"    {name}: {n} LGUs, {seconds}s ({len(futures) - len(pending)}/{len(futures)} merged)")
            if timeout_s:
                for future in [f for f in pending if now - started_at.get(f, now) > timeout_s]:
                    pending.discard(future)
                    skipped.append(futures[future][0])
                    print(f"    ! {futures[future][0]}: over {timeout_s / 60:.0f} min, skipped (rerun later)")
            if now - last_status >= 60 and pending:
                running = [futures[f][0] for f in pending if f in started_at]
                print(f"    ... {len(futures) - len(pending)}/{len(futures)} merged, {round(now - began)}s; "
                      f"running: {', '.join(running) or 'starting'}", flush=True)
                last_status = now
    except KeyboardInterrupt:
        print("\nInterrupted: stopping workers (finished provinces stay cached)", flush=True)
        _stop_pool(pool)
        raise SystemExit(130)
    if skipped:
        _stop_pool(pool)  # the skipped provinces are still running in their workers
    else:
        pool.shutdown()
    return frames, skipped


def layer_areas(
    key: str, pieces: dict[MapSource, dict], lgus: gpd.GeoDataFrame, workers: int, timeout_s: float | None = None
) -> pd.DataFrame:
    """Per-LGU km2 and % of land in each level of one layer, for the LGUs in `lgus`; one task per province.
    LGUs of a province skipped for time are left blank here, so the table keeps their previous values."""
    files_by_lgu: dict[str, list[Path]] = {}
    for result in pieces.values():
        for adm3 in result["lgus"]:
            files_by_lgu.setdefault(adm3, []).append(result["path"])
    tasks = []
    for adm2, province in lgus[lgus["adm3_pcode"].isin(files_by_lgu)].groupby("adm2_pcode"):
        codes = province["adm3_pcode"].tolist()
        paths = sorted({p for c in codes for p in files_by_lgu[c]})
        # Areas only change when a piece file or the set of LGUs does; key the cache on both.
        fingerprint = hashlib.sha1("|".join(map(str, paths + codes)).encode()).hexdigest()[:16]
        name = province["adm2_name"].iloc[0] if "adm2_name" in province else adm2
        tasks.append((paths, codes, CACHE_DIR / f"areas_{key}_{fingerprint}.parquet", name))
    tasks.sort(key=lambda task: -len(task[1]))  # big provinces first, so the slowest is not left for last
    frames, skipped = _merge_provinces(tasks, workers, timeout_s)
    skipped_codes = {c for t in tasks if t[3] in skipped for c in t[1]}
    areas = pd.concat(frames) if frames else pd.DataFrame({"adm3_pcode": [], "level": [], "m2": []})
    notes = sorted({n for note in areas.get("fallback", pd.Series(dtype=object)).dropna() for n in note.split("; ")})
    if notes:
        print(f"  {key}: {len(notes)} set operations used the part-by-part fallback (failing parts dropped):")
        for note in notes:
            print(f"    {note}")

    wide = areas.pivot_table(index="adm3_pcode", columns="level", values="m2", aggfunc="sum")
    wide = wide.reindex(index=lgus["adm3_pcode"], columns=list(LEVELS)).fillna(0)
    land = lgus.set_index("adm3_pcode")["area_m2"]
    out = pd.DataFrame(index=wide.index)
    for level in LEVELS:
        out[f"{key}_c{level}_pct"] = wide[level] / land * 100
    for level in LEVELS:
        out[f"{key}_c{level}_sqkm"] = wide[level] / 1e6
    if skipped:
        out.loc[out.index.isin(skipped_codes)] = np.nan
        print(f"  ! {key}: {len(skipped)} provinces skipped for time ({', '.join(skipped)}); "
              "their LGUs keep their previous values. Rerun with a longer --merge-timeout.")
    return out


# ---------------------------------------------------------------- NCR exposure and overlays


def read_population_points(bounds: tuple[float, float, float, float]) -> pd.DataFrame:
    """Population grid points inside a lon/lat box, one column per group (pop, eld, kid), joined on location."""
    min_lon, min_lat, max_lon, max_lat = bounds
    merged = None
    for column, relative_path in POPULATION_FILES.items():
        with zipfile.ZipFile(cfg.HAZARD_DIR / relative_path) as archive, archive.open(archive.namelist()[0]) as raw:
            batches = []
            # Stream the ~470 MB national CSV and keep only the box.
            for batch in pacsv.open_csv(raw, read_options=pacsv.ReadOptions(block_size=1 << 24)):
                lon, lat = batch.column("longitude"), batch.column("latitude")
                inside = pc.and_(
                    pc.and_(pc.greater_equal(lon, min_lon), pc.less_equal(lon, max_lon)),
                    pc.and_(pc.greater_equal(lat, min_lat), pc.less_equal(lat, max_lat)),
                )
                batches.append(batch.filter(inside))
        table = pa.Table.from_batches(batches).to_pandas()
        table = table.rename(columns={table.columns[2]: column})
        merged = table if merged is None else merged.merge(table, on=["longitude", "latitude"], how="left")
    return merged.fillna(0)


def population_exposure(ncr: gpd.GeoDataFrame, flood_levels: dict[str, gpd.GeoDataFrame]) -> pd.DataFrame:
    """Same table as the former legacy/expo.py: totals per LGU, people per flood level, elderly/under-5 exposed."""
    lo_lon, lo_lat, hi_lon, hi_lat = ncr.to_crs(WEB_CRS).total_bounds
    points = read_population_points((lo_lon - 0.01, lo_lat - 0.01, hi_lon + 0.01, hi_lat + 0.01))
    points = gpd.GeoDataFrame(
        points, geometry=gpd.points_from_xy(points["longitude"], points["latitude"]), crs=WEB_CRS
    ).to_crs(AREA_CRS)
    points = gpd.sjoin(points, ncr[["adm3_pcode", "adm3_name", "geometry"]], predicate="within", how="inner")
    points = points.drop(columns="index_right")
    print(f"  {len(points):,} population grid points in NCR")

    out = points.groupby(["adm3_pcode", "adm3_name"])[["pop", "eld", "kid"]].sum().reset_index()
    x, y = points.geometry.x.to_numpy(), points.geometry.y.to_numpy()
    for key, short in EXPOSURE_LAYERS.items():
        # Levels were resolved per LGU, so test each point only against its own LGU's polygons; a prepared
        # polygon with vectorized contains_xy is orders of magnitude faster than a spatial join here.
        hits = []
        for adm3, level, polygon in flood_levels[key][["adm3_pcode", "level", "geometry"]].itertuples(index=False):
            in_lgu = np.flatnonzero(points["adm3_pcode"].to_numpy() == adm3)
            shapely.prepare(polygon)
            inside = in_lgu[shapely.contains_xy(polygon, x[in_lgu], y[in_lgu])]
            hits.append(points.iloc[inside][["adm3_pcode", "pop", "eld", "kid"]].assign(level=level))
        hit = pd.concat(hits)
        by_level = hit.pivot_table(index="adm3_pcode", columns="level", values="pop", aggfunc="sum")
        by_level = by_level.reindex(columns=list(LEVELS), fill_value=0)
        by_level.columns = [f"{short}_pop_c{level}" for level in by_level.columns]
        any_level = hit.groupby("adm3_pcode")[["eld", "kid"]].sum()
        any_level.columns = [f"{short}_eld_exposed", f"{short}_kid_exposed"]
        out = out.join(by_level, on="adm3_pcode").join(any_level, on="adm3_pcode")
    out = out.fillna(0)
    for short in EXPOSURE_LAYERS.values():
        exposed = out[[f"{short}_pop_c{level}" for level in LEVELS]].sum(axis=1)
        out[f"{short}_exposed_pct"] = exposed / out["pop"] * 100
    return out.round(2)


def write_overlay(levels: gpd.GeoDataFrame, hazard: str, output: Path) -> int:
    """Simplified, web-ready overlay of one hazard layer; returns the file size in bytes."""
    # Simplify per LGU first: unioning the full-resolution polygons (millions of vertices) takes far longer.
    overlay = levels.copy()
    overlay["geometry"] = overlay.simplify(SIMPLIFY_TOLERANCE_M, preserve_topology=True)
    overlay = overlay.explode(index_parts=False)
    overlay = overlay[overlay.area >= MIN_PART_AREA_M2]
    overlay["geometry"] = overlay.make_valid()
    overlay = overlay.dissolve(by="level").reset_index()
    overlay["label"] = overlay["level"].map(LEVEL_LABELS)
    overlay["hazard"] = hazard
    overlay = overlay[["hazard", "level", "label", "geometry"]].to_crs(WEB_CRS)
    overlay["geometry"] = overlay.make_valid()
    output.unlink(missing_ok=True)
    overlay.to_file(output, driver="GeoJSON", COORDINATE_PRECISION=COORDINATE_DECIMALS, RFC7946="YES")
    return output.stat().st_size


# ---------------------------------------------------------------- main


def update_table(lgus: gpd.GeoDataFrame, built: pd.DataFrame) -> pd.DataFrame:
    """The per-LGU table with this run's columns written over the previous file's, so layers or regions can be
    built separately. A blank cell means that layer was not built for that LGU (0 means no mapped hazard area)."""
    table = lgus[["adm3_pcode", "adm3_name", "adm2_name"]].assign(area_sqkm=lgus["area_m2"] / 1e6)
    table = table.set_index("adm3_pcode")
    if cfg.HAZARD_LGU_PATH.exists():
        previous = pd.read_csv(cfg.HAZARD_LGU_PATH).set_index("adm3_pcode")
        table = table.join(previous.drop(columns=["adm3_name", "adm2_name", "area_sqkm"], errors="ignore"))
    for column in built.columns:
        if column not in table:
            table[column] = np.nan
        values = built[column].dropna()  # blank = not built this run (e.g. skipped for time): keep previous
        table.loc[values.index, column] = values
    # Layers in a fixed order; shares first (legacy order, read by pipeline.scores), then the areas behind them.
    layer_columns = [
        f"{key}_c{level}_{measure}" for measure in ("pct", "sqkm") for key in HAZARD_LAYERS for level in LEVELS
    ]
    present = [c for c in layer_columns if c in table]
    return table[["adm3_name", "adm2_name", "area_sqkm", *present]].round(2).reset_index()



def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--layers", nargs="+", choices=list(HAZARD_LAYERS), default=list(HAZARD_LAYERS))
    parser.add_argument(
        "--region", metavar="ADM1_PCODE",
        help="only LGUs in this region (e.g. PH13 for NCR) and the maps that overlap it; other rows are kept as they are",
    )
    parser.add_argument("--skip-exposure", action="store_true", help="skip the NCR population exposure step")
    parser.add_argument("--workers", type=int, default=max(1, min(8, (os.cpu_count() or 2) - 1)))
    parser.add_argument(
        "--merge-timeout", type=float, default=None, metavar="MINUTES",
        help="skip a province whose level merge runs longer than this (listed at the end; rerun later)",
    )
    args = parser.parse_args()
    warnings.filterwarnings("ignore")
    if not cfg.HAZARD_DIR.exists():
        sys.exit(f"{cfg.HAZARD_DIR} is missing. It holds the raw NOAH maps (gitignored); see backend/pipeline/README.md")
    missing_population = [p for p in POPULATION_FILES.values() if not (cfg.HAZARD_DIR / p).exists()]
    if missing_population and not args.skip_exposure:
        sys.exit("Population files are missing (or pass --skip-exposure):\n  " + "\n  ".join(missing_population))
    cfg.OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    lgus = load_lgu_boundaries()
    ncr_codes = lgus.loc[lgus["adm1_pcode"] == NCR_REGION_PCODE, "adm3_pcode"].tolist()
    print(f"{len(lgus):,} cities and municipalities ({len(ncr_codes)} in NCR); {args.workers} workers")

    tiles = build_lgu_tiles(lgus)
    scope = lgus if args.region is None else lgus[lgus["adm1_pcode"] == args.region]
    if scope.empty:
        sys.exit(f"No LGUs in region {args.region}")
    if args.region:
        print(f"Region {args.region}: {len(scope)} LGUs")
    built = pd.DataFrame(index=pd.Index(scope["adm3_pcode"], name="adm3_pcode"))
    ncr_levels: dict[str, gpd.GeoDataFrame] = {}
    for key in args.layers:
        started = time.time()
        print(f"Layer {key}")
        sources = discover_sources(HAZARD_LAYERS[key])
        if not sources:
            sys.exit(f"No shapefiles found under {cfg.HAZARD_DIR / HAZARD_LAYERS[key].folder}")
        if args.region:
            sources = sources_overlapping(sources, scope)
        pieces = build_piece_cache(key, sources, args.workers, tiles)
        built = built.join(layer_areas(key, pieces, scope, args.workers, args.merge_timeout and args.merge_timeout * 60))
        ncr_files = [r["path"] for r in pieces.values() if set(r["lgus"]) & set(ncr_codes)]
        if (key in EXPOSURE_LAYERS or key in OVERLAY_LAYERS) and set(ncr_codes) <= set(scope["adm3_pcode"]):
            ncr_levels[key] = resolve_levels(read_pieces(ncr_files, ncr_codes))
        mapped = (built[[f"{key}_c{level}_sqkm" for level in LEVELS]].sum(axis=1) > 0).sum()
        print(f"  {key}: {mapped:,} LGUs with mapped hazard area, {round(time.time() - started)}s")

    table = update_table(lgus, built)
    table.to_csv(cfg.HAZARD_LGU_PATH, index=False)
    ncr_table = table[table["adm3_pcode"].isin(ncr_codes)]
    if ncr_table.notna().all().all():  # pipeline.scores needs every layer for NCR
        ncr_table.to_csv(cfg.HAZARD_NCR_PATH, index=False)
    else:
        print(f"  ! {cfg.HAZARD_NCR_PATH.name} not written: some layers are not built for NCR yet")

    ncr = lgus[lgus["adm3_pcode"].isin(ncr_codes)]
    exposure = None
    if not args.skip_exposure and set(EXPOSURE_LAYERS) <= set(ncr_levels):
        print("NCR population exposure (Meta 2020)")
        exposure = population_exposure(ncr, ncr_levels)
        exposure.to_csv(cfg.EXPOSURE_NCR_PATH, index=False)

    overlay_sizes = {}
    for key, hazard_name in OVERLAY_LAYERS.items():
        if key in ncr_levels:
            output = cfg.OUTPUT_DIR / f"hazard_overlay_{hazard_name}.geojson"
            overlay_sizes[output.name] = write_overlay(ncr_levels[key], hazard_name, output)

    print("Summary")
    for path in (cfg.HAZARD_LGU_PATH, cfg.HAZARD_NCR_PATH, cfg.EXPOSURE_NCR_PATH):
        if path.exists():
            print(f"  {path.name}: {len(pd.read_csv(path)):,} rows, {path.stat().st_size / 1e3:.0f} KB")
    if exposure is not None:
        print(f"  NCR population counted: {exposure['pop'].sum():,.0f}")
    for name, size in overlay_sizes.items():
        print(f"  {name}: {size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
