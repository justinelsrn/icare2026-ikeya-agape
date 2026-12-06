"""LGU-year finance profile: LDRRMF (70% fund + QRF) joined to Annual Regular Income, with checks M1-M5."""

import numpy as np
import pandas as pd

from . import config as cfg

ARI_COLUMN = "ANNUAL REGULAR INCOME (ARI) | TOTAL OTHER SHARES FROM NATIONAL TAX COLLECTION"
LDRRMF_COLUMNS = {
    "70% LDRRMF | Budget Appropriation": "fund70_approp",
    "70% LDRRMF | Expenditures": "fund70_spent",
    "30% QUICK RESPONSE FUND | Budget Appropriation": "qrf_approp",
    "30% QUICK RESPONSE FUND | Expenditures": "qrf_spent",
    "TOTAL | Budget Appropriation": "ldrrmf_approp",
    "TOTAL | Expenditures": "ldrrmf_spent",
}
LGU_TYPES = ("City", "Municipality")


def load_ldrrmf() -> pd.DataFrame:
    df = pd.read_parquet(cfg.LDRRMF_PATH)
    df = df[df["fiscal_year"].between(cfg.FIRST_YEAR, cfg.LATEST_YEAR)].copy()
    for column in LDRRMF_COLUMNS:
        df[column] = pd.to_numeric(df[column], errors="coerce").astype("float64")
    return df


def load_ari() -> pd.DataFrame:
    """ARI values are pesos even though source_units says PHP_million (design doc A4)."""
    df = pd.read_parquet(cfg.ARI_PATH)
    df = df[df["fiscal_year"].between(cfg.FIRST_YEAR, cfg.LATEST_YEAR)].copy()
    df[ARI_COLUMN] = pd.to_numeric(df[ARI_COLUMN], errors="coerce").astype("float64")
    return df


def city_or_municipality_rows(df: pd.DataFrame) -> pd.DataFrame:
    """Keep cities and municipalities. LDRRMF 2021 has no LGU TYPE, so provinces are spotted by name = province."""
    typed = df["LGU TYPE"].isin(LGU_TYPES)
    untyped_non_province = df["LGU TYPE"].isna() & (df["LGU NAME"].str.upper() != df["PROVINCE"].str.upper())
    return df[typed | untyped_non_province]


def _pct(numerator: pd.Series, denominator: pd.Series) -> pd.Series:
    return (numerator / denominator.where(denominator > 0) * 100).astype("float64")


def _floor_check(share: pd.Series) -> pd.Series:
    """below (< 4.75%), at_floor (4.75-5.25%), above (> 5.25%) or no_data; same rule as app/domain/floor.py."""
    status = np.select(
        [share.isna(), (share - cfg.LDRRMF_FLOOR_PCT).abs() <= cfg.AT_FLOOR_BAND_PP, share > cfg.LDRRMF_FLOOR_PCT],
        ["no_data", "at_floor", "above"],
        default="below",
    )
    return pd.Series(status, index=share.index)


def _qrf_check(qrf_share: pd.Series) -> pd.Series:
    ok = (qrf_share - cfg.QRF_SHARE_PCT).abs() <= cfg.QRF_TOLERANCE_PP
    return pd.Series(np.where(qrf_share.isna(), "no_data", np.where(ok, "pass", "check")), index=qrf_share.index)


def _consecutive_floor_years(profile: pd.DataFrame) -> pd.Series:
    """Running count of consecutive years with LDRRMF within +-0.25 pp of 5% (resets on a miss)."""
    at_floor = (profile["ldrrmf_share_ari_pct"] - cfg.LDRRMF_FLOOR_PCT).abs() <= cfg.FLOOR_BUDGETING_BAND_PP
    streak_id = (~at_floor).groupby(profile["psgc"]).cumsum()
    return at_floor.groupby([profile["psgc"], streak_id]).cumsum().astype(int)


def build_profile(ldrrmf: pd.DataFrame, ari: pd.DataFrame, crosswalk: pd.DataFrame) -> pd.DataFrame:
    """One row per (psgc, fiscal_year) for cities and municipalities with LDRRMF data."""
    keys = ["PROVINCE", "LGU NAME"]
    cw = crosswalk.rename(columns={"blgf_province": "PROVINCE", "blgf_lgu_name": "LGU NAME"})[keys + ["psgc"]]
    cw = cw.drop_duplicates(keys)

    fin = city_or_municipality_rows(ldrrmf).merge(cw, on=keys, how="inner")
    fin = fin.rename(columns=LDRRMF_COLUMNS)[["psgc", "fiscal_year", "LGU TYPE", *LDRRMF_COLUMNS.values()]]
    # A few LGUs appear twice in a year under two spellings; keep the larger appropriation.
    fin = fin.sort_values("ldrrmf_approp", ascending=False).drop_duplicates(["psgc", "fiscal_year"])

    income = city_or_municipality_rows(ari).merge(cw, on=keys, how="inner")
    income = income.rename(columns={ARI_COLUMN: "ari", "LGU TYPE": "ari_lgu_type", "INCOME CLASS": "income_class"})
    income["ari"] = income["ari"].where(income["ari"] > 0)  # an ARI of 0 means not reported: treat as missing
    income = income.sort_values("ari", ascending=False).drop_duplicates(["psgc", "fiscal_year"])
    income = income[["psgc", "fiscal_year", "ari", "ari_lgu_type", "income_class"]]

    profile = fin.merge(income, on=["psgc", "fiscal_year"], how="left")
    profile["lgu_type"] = profile["LGU TYPE"].fillna(profile["ari_lgu_type"])
    profile = profile.drop(columns=["LGU TYPE", "ari_lgu_type"]).sort_values(["psgc", "fiscal_year"])

    profile["ldrrmf_share_ari_pct"] = _pct(profile["ldrrmf_approp"], profile["ari"])
    profile["qrf_share_pct"] = _pct(profile["qrf_approp"], profile["ldrrmf_approp"])
    profile["fund70_utilization_pct"] = _pct(profile["fund70_spent"], profile["fund70_approp"])
    profile["qrf_utilization_pct"] = _pct(profile["qrf_spent"], profile["qrf_approp"])
    profile["ldrrmf_utilization_pct"] = _pct(profile["ldrrmf_spent"], profile["ldrrmf_approp"])
    profile["unspent"] = (profile["ldrrmf_approp"] - profile["ldrrmf_spent"]).clip(lower=0)

    profile["check_floor"] = _floor_check(profile["ldrrmf_share_ari_pct"])             # M1
    profile["floor_gap_pesos"] = (                                                      # pesos needed to reach 5%
        profile["ari"] * cfg.LDRRMF_FLOOR_PCT / 100 - profile["ldrrmf_approp"]
    ).clip(lower=0)
    profile["check_qrf"] = _qrf_check(profile["qrf_share_pct"])                        # M2
    profile["flag_idle_funds"] = profile["fund70_utilization_pct"] < cfg.IDLE_UTILIZATION_PCT  # M4
    profile["floor_budgeting_years"] = _consecutive_floor_years(profile)                # M5
    profile["flag_floor_budgeting"] = profile["floor_budgeting_years"] >= cfg.FLOOR_BUDGETING_MIN_YEARS
    return profile.reset_index(drop=True)
