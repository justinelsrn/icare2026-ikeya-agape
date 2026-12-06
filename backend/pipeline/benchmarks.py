"""Comparison figures for the LGU panel: medians and totals by province, region, peer group and nation.

Built from city and municipal rows only, so an LGU is always compared with LGUs of the same kind.
"""

import pandas as pd

from pipeline.config import LDRRMF_FLOOR_PCT

AREA_LEVELS = {"province": "province", "region": "region", "peer_group": "peer_group"}


def _summarize(rows: pd.DataFrame, keys: list[str]) -> pd.DataFrame:
    grouped = rows.groupby(keys, dropna=True)
    return grouped.agg(
        n_lgus=("psgc", "nunique"),
        median_share_ari_pct=("ldrrmf_share_ari_pct", "median"),
        median_fund70_utilization_pct=("fund70_utilization_pct", "median"),
        median_qrf_utilization_pct=("qrf_utilization_pct", "median"),
        median_ldrrmf_approp=("ldrrmf_approp", "median"),
        share_meeting_floor_pct=("ldrrmf_share_ari_pct", lambda s: (s >= LDRRMF_FLOOR_PCT).mean() * 100),
        share_at_floor_pct=("check_floor", lambda s: (s == "at_floor").mean() * 100),
        share_idle_funds_pct=("flag_idle_funds", lambda s: s.mean() * 100),
        total_ldrrmf_approp=("ldrrmf_approp", "sum"),
        total_unspent=("unspent", "sum"),
    ).reset_index()


def build_benchmarks(profile: pd.DataFrame, lgus: pd.DataFrame) -> pd.DataFrame:
    """Long table: one row per (level, area, fiscal_year). National rows use area = 'Philippines'."""
    rows = profile.merge(lgus[["psgc", *AREA_LEVELS.values()]], on="psgc", how="left")
    parts = []
    for level, column in AREA_LEVELS.items():
        summary = _summarize(rows, [column, "fiscal_year"]).rename(columns={column: "area"})
        parts.append(summary.assign(level=level))
    parts.append(_summarize(rows.assign(area="Philippines"), ["area", "fiscal_year"]).assign(level="national"))
    columns = ["level", "area", "fiscal_year"]
    result = pd.concat(parts, ignore_index=True)
    return result[columns + [c for c in result.columns if c not in columns]]
