"""Build the flood layer of the interactive LGU map (/lgu/[psgc]/map): Metro Manila's 100-year flood zones cut by LGU.

Usage (from backend/), after `python -m pipeline.build_hazard` and `python -m pipeline.run`:
    python -m pipeline.build_lgu_flood_maps

Reads the committed hazard_overlay_flood100.geojson, so the raw hazard maps are not needed. Output in
backend/data/processed (committed): impact_monitoring_flood_maps.parquet, per LGU its boundary and flood zones as GeoJSON.
"""

import json

import geopandas as gpd
import pandas as pd
import shapely

from . import config as cfg
from .build_hazard import AREA_CRS, NCR_REGION_PCODE, WEB_CRS, load_lgu_boundaries

FLOOD_PATH = cfg.OUTPUT_DIR / "hazard_overlay_flood100.geojson"
OUTPUT_PATH = cfg.OUTPUT_DIR / "impact_monitoring_flood_maps.parquet"

BOUNDARY_TOLERANCE_M = 5
COORD_GRID = 1e-5  # ~1 m


def to_geojson(geometry: shapely.Geometry) -> str:
    return shapely.to_geojson(shapely.set_precision(geometry, COORD_GRID))


def polygons_only(geometry: shapely.Geometry) -> shapely.MultiPolygon:
    """Drops the stray lines and points left where zones touch."""
    parts = shapely.get_parts(shapely.get_parts(geometry))
    return shapely.MultiPolygon([p for p in parts if p.geom_type == "Polygon"])


def load_flood_zones() -> dict[int, shapely.MultiPolygon]:
    features = json.loads(FLOOD_PATH.read_text(encoding="utf-8"))["features"]
    return {
        f["properties"]["level"]: polygons_only(shapely.make_valid(shapely.geometry.shape(f["geometry"])))
        for f in features
    }


def main() -> None:
    boundaries = load_lgu_boundaries().to_crs(AREA_CRS)
    ncr = boundaries[boundaries["adm1_pcode"] == NCR_REGION_PCODE]
    # Simplified as one coverage, so neighbours keep sharing their border.
    ncr = gpd.GeoDataFrame(
        {"adm3_pcode": ncr["adm3_pcode"]},
        geometry=shapely.coverage_simplify(ncr.geometry.to_numpy(), BOUNDARY_TOLERANCE_M),
        crs=AREA_CRS,
    ).to_crs(WEB_CRS)
    lgus = pd.read_parquet(cfg.OUTPUT_DIR / "lgus.parquet", columns=["psgc", "boundary_pcode"])
    psgc_of = lgus.set_index("boundary_pcode")["psgc"]
    zones = load_flood_zones()

    rows = []
    for adm3, boundary in zip(ncr["adm3_pcode"], ncr.geometry):
        row = {"psgc": psgc_of[adm3], "boundary": to_geojson(boundary)}
        for level, zone in zones.items():
            row[f"flood_{level}"] = to_geojson(polygons_only(shapely.intersection(zone, boundary)))
        rows.append(row)
    pd.DataFrame(rows).sort_values("psgc").to_parquet(OUTPUT_PATH, index=False, compression="zstd")
    print(f"{OUTPUT_PATH.name}: {len(rows)} LGUs, {OUTPUT_PATH.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
