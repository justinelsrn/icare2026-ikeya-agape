"""LGU master table and risk-vs-spending gap (design doc §2.3).

Need: risk (H x E x V) ranked among the 17 NCR LGUs; vulnerability alone, ranked within peer group, elsewhere.
Effort: mean of percentile ranks of LDRRMF share of income and 70%-fund utilization (3-year averages),
ranked within the same comparison set. Gap = need - effort, from -100 to 100. Exploratory indicator only.
"""

import numpy as np
import pandas as pd

from . import config as cfg

MASTER_COLUMNS = {
    "psgc10": "psgc",
    "name": "name",
    "Province": "province",
    "Region": "region",
    "level": "psa_level",
    "bnd_pcode": "census_pcode",  # boundary-style code derived from the 2020 census code
    "income_class": "income_class_2020",
    "pop2020": "population_2020",
}


def load_master() -> pd.DataFrame:
    """PSGC master list plus every vulnerability, hazard, exposure and risk column built earlier."""
    vuln = pd.read_parquet(cfg.VULNERABILITY_PATH).rename(columns=MASTER_COLUMNS)
    vuln["province"] = vuln["province"].str.replace(r"\s*\(Not a Province\)", "", regex=True)
    vuln["is_ncr"] = vuln["region"].str.contains("NCR")
    return vuln


def attach_ncr_hazard(master: pd.DataFrame) -> pd.DataFrame:
    """Add NOAH hazard shares (all layers and classes) and exposed population for the NCR pilot, then the
    national flood hazard map value (see `fill_national_flood_hazard`)."""
    hazard = pd.read_csv(cfg.HAZARD_NCR_PATH).drop(columns=["adm3_name", "adm2_name"])
    exposure = pd.read_csv(cfg.EXPOSURE_NCR_PATH).drop(columns=["adm3_name"])
    hazard = hazard.add_prefix("hz_").rename(columns={"hz_adm3_pcode": "boundary_pcode"})
    exposure = exposure.add_prefix("ex_").rename(columns={"ex_adm3_pcode": "boundary_pcode"})
    master = master.merge(hazard, on="boundary_pcode", how="left").merge(exposure, on="boundary_pcode", how="left")
    return fill_national_flood_hazard(master)


# Same fixed bands as the NCR pilot's hazard_class (share of land in medium or high hazard, %).
HAZARD_CLASS_EDGES = [-0.01, 10, 20, 35, 50, 100.01]


def fill_national_flood_hazard(master: pd.DataFrame) -> pd.DataFrame:
    """`hazard_medhigh_pct` / `hazard_class` for every LGU with a NOAH flood map, plus `hazard_return_period`.

    Medium + high share of land in the 100-year flood map; where that layer is not built yet for an LGU, the
    25-year map (`hazard_return_period` says which). LGUs with no mapped flood area in any return period stay
    blank (no NOAH map), never 0. NCR keeps its pilot values, so risk and need are unchanged; outside NCR these
    columns only feed the map and enter no score.
    """
    table = pd.read_csv(cfg.HAZARD_LGU_PATH).set_index("adm3_pcode")
    medhigh = {rp: table[f"flood{rp}_c2_pct"] + table[f"flood{rp}_c3_pct"] for rp in (100, 25)}
    share = medhigh[100].combine_first(medhigh[25])
    return_period = pd.Series(np.where(medhigh[100].notna(), 100.0, 25.0), index=table.index)
    mapped = table.filter(regex=r"^flood\d+_c\d_pct$").sum(axis=1) > 0
    national = pd.DataFrame({
        "hazard_medhigh_pct": share.where(mapped),
        "hazard_class": pd.cut(share, HAZARD_CLASS_EDGES, labels=[1, 2, 3, 4, 5]).astype(float).where(mapped),
        "hazard_return_period": return_period.where(mapped),
    })
    national = master[["boundary_pcode"]].join(national, on="boundary_pcode")
    is_pilot = master["hazard_medhigh_pct"].notna()
    master = master.assign(hazard_return_period=np.where(is_pilot, 100.0, np.nan))
    for column in ("hazard_medhigh_pct", "hazard_class", "hazard_return_period"):
        master[column] = master[column].where(is_pilot, national[column])
    return master


def assign_peer_groups(master: pd.DataFrame, profile: pd.DataFrame) -> pd.DataFrame:
    """Peer group = LGU type x quintile of latest-year ARI within that type (income class is blank from 2023)."""
    latest = (
        profile.dropna(subset=["ari"])
        .sort_values("fiscal_year")
        .groupby("psgc")
        .tail(1)[["psgc", "lgu_type", "ari"]]
        .rename(columns={"ari": "peer_ari", "lgu_type": "lgu_type"})
    )
    latest["ari_quintile"] = latest.groupby("lgu_type")["peer_ari"].transform(
        lambda s: pd.qcut(s.rank(method="first"), cfg.ARI_QUINTILES, labels=False) + 1
    )
    latest["peer_group"] = latest["lgu_type"] + " · income quintile " + latest["ari_quintile"].astype(str)
    return master.merge(latest.drop(columns="peer_ari"), on="psgc", how="left")


def _effort_inputs(profile: pd.DataFrame) -> pd.DataFrame:
    first = cfg.LATEST_YEAR - cfg.EFFORT_WINDOW_YEARS + 1
    window = profile[profile["fiscal_year"].between(first, cfg.LATEST_YEAR)]
    return window.groupby("psgc").agg(
        share_3yr_pct=("ldrrmf_share_ari_pct", "mean"),
        utilization_3yr_pct=("fund70_utilization_pct", "mean"),
    )


def _pct_rank(series: pd.Series, groups: pd.Series) -> pd.Series:
    return series.groupby(groups).rank(pct=True) * 100


def compute_gap(master: pd.DataFrame, profile: pd.DataFrame) -> pd.DataFrame:
    df = master.merge(_effort_inputs(profile), left_on="psgc", right_index=True, how="left")
    # NCR LGUs are compared with each other on full risk; everyone else within peer group on vulnerability.
    df["comparison_set"] = np.where(df["is_ncr"], "NCR (risk)", df["peer_group"])
    df["need_basis"] = np.where(df["is_ncr"], "risk", "vulnerability")
    need_raw = np.where(df["is_ncr"], df["risk_raw"], df["vuln_raw"])
    df["need_score"] = _pct_rank(pd.Series(need_raw, index=df.index), df["comparison_set"])
    effort_parts = pd.concat(
        [
            _pct_rank(df["share_3yr_pct"], df["comparison_set"]),
            _pct_rank(df["utilization_3yr_pct"], df["comparison_set"]),
        ],
        axis=1,
    )
    df["effort_score"] = effort_parts.mean(axis=1, skipna=False)
    df["gap_score"] = (df["need_score"] - df["effort_score"]).round(1)
    df["flag_high_gap"] = df["gap_score"] > cfg.HIGH_GAP_THRESHOLD
    return df
