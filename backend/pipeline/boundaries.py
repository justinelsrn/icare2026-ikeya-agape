"""Simplified municipal boundaries for the web map (TopoJSON, target <= 3 MB).

Uses mapshaper (Node) for topology-aware simplification so neighbouring towns keep shared edges.
"""

import subprocess
import tempfile
from pathlib import Path

import geopandas as gpd
import pandas as pd

from . import config as cfg
from .names import normalize_name, normalize_province

SIMPLIFY_PERCENT = "2%"  # share of vertices kept (Visvalingam weighted); tuned to land under 3 MB


def load_boundaries() -> gpd.GeoDataFrame:
    return gpd.read_file(cfg.ADM3_SHAPEFILE, columns=["adm3_pcode", "adm3_name", "adm2_name"])


def resolve_boundary_codes(master: pd.DataFrame, boundaries: gpd.GeoDataFrame) -> pd.DataFrame:
    """Add `boundary_pcode` (COD-AB adm3_pcode) to the PSGC master list.

    Codes are not stable: the boundary file numbers the 2022 Maguindanao del Norte/Sur towns differently from
    both the 2020 census code and the PSGC, so a code match can land on the wrong town. Try in order:
    province + name -> 2020 census code -> current PSGC prefix.
    """
    valid = set(boundaries["adm3_pcode"])
    from_psgc = ("PH" + master["psgc"].str[:7]).where(lambda s: s.isin(valid))
    from_census = master["census_pcode"].where(master["census_pcode"].isin(valid))
    by_name = dict(
        zip(
            zip(boundaries["adm2_name"].map(normalize_province), boundaries["adm3_name"].map(normalize_name)),
            boundaries["adm3_pcode"],
        )
    )
    from_name = pd.Series(
        [by_name.get((normalize_province(p), normalize_name(n))) for p, n in zip(master["province"], master["name"])],
        index=master.index,
    )
    resolved = from_name.fillna(from_census).fillna(from_psgc)
    # Two PSGC rows must never claim the same shape.
    resolved = resolved.mask(resolved.duplicated(keep="first"))
    return master.assign(boundary_pcode=resolved)


def export_topojson(boundaries: gpd.GeoDataFrame, master: pd.DataFrame, output: Path) -> int:
    """Write boundaries keyed by PSGC with name and province; returns the file size in bytes."""
    lookup = master[["boundary_pcode", "psgc", "name", "province"]]
    shapes = boundaries.merge(lookup, left_on="adm3_pcode", right_on="boundary_pcode", how="left")
    shapes = shapes[["psgc", "name", "province", "adm3_pcode", "geometry"]]
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "adm3.geojson"
        shapes.to_file(source, driver="GeoJSON")
        subprocess.run(
            [
                "npx", "-y", "mapshaper", str(source),
                "-simplify", "weighted", SIMPLIFY_PERCENT, "keep-shapes",
                "-clean",
                "-o", "format=topojson", "quantization=1e5", "id-field=psgc", str(output), "force",
            ],
            check=True,
            shell=False,
        )
    return output.stat().st_size
