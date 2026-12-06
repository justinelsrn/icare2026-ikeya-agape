"""Intervention cost reference and flood-control projects per LGU (design doc §2.4).

Source: BetterGov flood-control projects (clean `typeof_work`), joined 100% to DPWH contracts by contract_id
for valid coordinates. Contractor names are dropped on purpose (ethics rule: structural findings only).
"""

import geopandas as gpd
import pandas as pd

from . import config as cfg

# typeof_work -> (intervention type shown in the DSS, hazards it addresses)
INTERVENTION_TYPES: dict[str, tuple[str, tuple[str, ...]]] = {
    "Construction of Flood Mitigation Structure": ("Flood mitigation structure", ("flood",)),
    "Construction of Flood Mitigation Facility": ("Flood mitigation structure", ("flood",)),
    "Construction of Revetment": ("Revetment", ("flood", "storm_surge")),
    "Construction of Slope Protection Structure": ("Slope protection", ("landslide",)),
    "Rehabilitation / Major Repair of Slope Protection Structure": ("Slope protection", ("landslide",)),
    "Construction of Drainage Structure": ("Drainage (new)", ("flood",)),
    "Upgrading of Drainage Structure": ("Drainage (new)", ("flood",)),
    "Rehabilitation / Major Repair of Drainage Structure": ("Drainage rehab/repair", ("flood",)),
    "Rehabilitation / Major Repair of Flood Control Structure": ("Flood control rehab", ("flood",)),
    "Rehabilitation / Major Repair of Flood Mitigation Facility": ("Flood control rehab", ("flood",)),
    "Construction of Dike": ("Dike", ("flood",)),
    "Construction of Spur Dike": ("Dike", ("flood",)),
}
OTHER_TYPE = ("Other flood works", ("flood",))


def load_projects() -> pd.DataFrame:
    flood = pd.read_parquet(cfg.FLOOD_CONTROL_PATH)
    dpwh = pd.read_parquet(cfg.DPWH_PATH, columns=["contract_id", "latitude", "longitude", "has_valid_coords"])
    df = flood.drop(columns=["latitude", "longitude", "has_valid_coords"]).merge(dpwh, on="contract_id", how="left")
    mapped = df["typeof_work"].map(lambda t: INTERVENTION_TYPES.get(t, OTHER_TYPE))
    df["intervention_type"] = mapped.str[0]
    df["hazards"] = mapped.str[1].map(",".join)
    df["cost"] = pd.to_numeric(df["contract_cost"], errors="coerce").astype("float64")
    return df


def build_cost_table(projects: pd.DataFrame) -> pd.DataFrame:
    """Cost quartiles per intervention type, used for 'fits LDRRMF / needs co-financing' labels."""
    grouped = projects.dropna(subset=["cost"]).groupby(["intervention_type", "hazards"])["cost"]
    table = grouped.describe(percentiles=[0.25, 0.5, 0.75])[["count", "25%", "50%", "75%"]]
    table.columns = ["n_projects", "cost_p25", "cost_median", "cost_p75"]
    table = table.reset_index().sort_values("n_projects", ascending=False)
    table["n_projects"] = table["n_projects"].astype(int)
    table["source"] = "BetterGov flood control projects and DPWH contracts, 2018-2025"
    return table


def locate_projects(projects: pd.DataFrame, boundaries: gpd.GeoDataFrame, master: pd.DataFrame) -> pd.DataFrame:
    """Point-in-polygon on DPWH coordinates -> boundary pcode -> PSGC. Projects without valid points are dropped."""
    valid = projects[projects["has_valid_coords"].fillna(False).astype(bool)]
    points = gpd.GeoDataFrame(valid, geometry=gpd.points_from_xy(valid["longitude"], valid["latitude"]), crs="EPSG:4326")
    joined = gpd.sjoin(points, boundaries[["adm3_pcode", "geometry"]], how="inner", predicate="within")
    joined = joined.merge(
        master[["boundary_pcode", "psgc"]], left_on="adm3_pcode", right_on="boundary_pcode", how="inner"
    )
    columns = [
        "psgc", "contract_id", "intervention_type", "typeof_work", "hazards", "cost",
        "infra_year", "completion_year", "completion_date_actual", "latitude", "longitude",
    ]
    return pd.DataFrame(joined[columns]).sort_values(["psgc", "completion_year"]).reset_index(drop=True)
