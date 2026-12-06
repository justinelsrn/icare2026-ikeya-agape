"""Impact evidence per intervention type: stacked difference-in-differences (design doc §3).

Question: after a town gets its first completed DPWH flood-control contract of a given type, do typhoon and
monsoon impacts there fall, compared with towns in the same province that had not got one yet?

- Outcome: log(1 + affected families) per town and year, summed over DSWD DROMIC events (sakuna, CC BY 4.0).
  A town absent from every report in a year counts as 0 affected families.
- Treatment: first completion year of a DPWH "Flood Control & Drainage" contract located in the town, by type
  (type read from the contract description). DPWH contracts cover 2016-2025.
- Stacked DiD: one sub-experiment per cohort year g. Treated = towns first treated in g. Controls = towns in the
  same province not treated with that type before g + POST_YEARS + 1. Window g-3..g+2. Town-by-stack and
  province-by-year-by-stack fixed effects, standard errors clustered by province.
- Event study on the same stack for the pre-trend check (leads -3 and -2; -1 is the reference year).

Results describe average project types, never a specific project, LGU or contractor (ethics rule).
"""

import math
import re
import urllib.request
from dataclasses import dataclass

import geopandas as gpd
import numpy as np
import pandas as pd

from . import config as cfg
from .names import normalize_name, normalize_province

SAKUNA_RELEASE = "https://github.com/OrcaDS/sakuna/releases/latest/download"
SAKUNA_TABLES = ("impacts", "events")

OUTCOME_YEARS = range(2017, cfg.LATEST_YEAR + 1)  # sakuna starts 2017; 2026 is a partial year
PRE_YEARS, POST_YEARS = 3, 2
MIN_TREATED_TOWNS = 30
PRETREND_ALPHA = 0.05
ALL_TYPES = "All flood-control works"

SOURCES = [
    {"name": "DSWD DROMIC situation reports, cleaned by sakuna", "url": "https://github.com/OrcaDS/sakuna",
     "license": "CC BY 4.0"},
    {"name": "BetterGov DPWH contracts, Flood Control & Drainage, 2016-2025 (ICARE 2026 starter data)"},
]
LIMITS = [
    "Selection: projects go to flood-prone towns, so treated and control towns can differ in ways the model "
    "does not see.",
    "Spillovers: works upstream can protect towns downstream, which shrinks the measured difference.",
    "Exposure noise: storm tracks and strength vary by year, and DSWD counts reflect response, not damage alone.",
    "Short follow-up: at most 2 years after completion are used.",
    "National DPWH works, not LGU-funded items; an average for the project type, not an audit of any project.",
]
METHOD = (
    "Stacked difference-in-differences: towns after their first completed DPWH contract of this type vs towns "
    "in the same province without one yet, 3 years before to 2 years after, town and province-year fixed effects, "
    "errors clustered by province. Outcome: log(1 + families affected by typhoons and monsoon floods)."
)

# Ordered: the first pattern that matches the contract description wins. Names match intervention_costs.
_TYPE_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("Slope protection", re.compile(r"SLOPE PROTECTION")),
    ("Drainage rehab/repair", re.compile(r"(REHAB|REPAIR|DECLOG|DESILT).*DRAINAGE|DRAINAGE.*(REHAB|REPAIR)")),
    ("Drainage (new)", re.compile(r"DRAINAGE|CANAL|CULVERT")),
    ("Dike", re.compile(r"\bDIKE")),
    ("Revetment", re.compile(r"REVETMENT|SEAWALL|SEA WALL")),
    ("Flood control rehab", re.compile(r"(REHAB|REPAIR).*FLOOD")),
    ("Flood mitigation structure", re.compile(r"FLOOD")),
)


# ---------------------------------------------------------------- inputs


def _sakuna_path(table: str):
    return cfg.REFERENCE_DIR / f"sakuna_{table}.parquet"


def download_sakuna(refresh: bool = False) -> None:
    """Fetch the sakuna release tables into data/reference (small: under 1 MB)."""
    cfg.REFERENCE_DIR.mkdir(parents=True, exist_ok=True)
    for table in SAKUNA_TABLES:
        path = _sakuna_path(table)
        if refresh or not path.exists():
            urllib.request.urlretrieve(f"{SAKUNA_RELEASE}/{table}.parquet", path)


def load_outcomes(lgus: pd.DataFrame) -> pd.DataFrame:
    """Town x year panel of affected families and damaged houses, zero-filled, for every LGU in `lgus`."""
    download_sakuna()
    impacts = pd.read_parquet(_sakuna_path("impacts"))
    events = pd.read_parquet(_sakuna_path("events"), columns=["event_id", "event_year"])
    impacts = impacts.merge(events, on="event_id", how="left")

    # sakuna uses current PSGC codes; Negros Island Region towns moved to new codes in 2024, so fall back to
    # province + name for codes our master list does not know.
    known = set(lgus["psgc"])
    by_name = dict(zip(zip(lgus["province"].map(normalize_province), lgus["name"].map(normalize_name)), lgus["psgc"]))
    by_name_only = (
        lgus.assign(key=lgus["name"].map(normalize_name)).drop_duplicates("key", keep=False).set_index("key")["psgc"]
    )
    fallback = [
        by_name.get((normalize_province(p), normalize_name(t))) or by_name_only.get(normalize_name(t))
        for p, t in zip(impacts["province"], impacts["town"])
    ]
    impacts["psgc"] = impacts["psgc_code"].where(impacts["psgc_code"].isin(known), pd.Series(fallback, index=impacts.index))

    impacts["houses_damaged"] = impacts[["houses_totally_damaged", "houses_partially_damaged"]].sum(axis=1, min_count=1)
    yearly = (
        impacts.dropna(subset=["psgc"])
        .groupby(["psgc", "event_year"])[["affected_families", "houses_damaged"]]
        .sum(min_count=1)
        .reset_index()
        .rename(columns={"event_year": "year"})
    )
    grid = pd.MultiIndex.from_product([lgus["psgc"], OUTCOME_YEARS], names=["psgc", "year"]).to_frame(index=False)
    panel = grid.merge(yearly, on=["psgc", "year"], how="left").fillna({"affected_families": 0, "houses_damaged": 0})
    return panel.merge(lgus[["psgc", "province"]], on="psgc")


def classify_contract(description: str) -> str:
    text = str(description).upper()
    return next((name for name, pattern in _TYPE_PATTERNS if pattern.search(text)), "Flood mitigation structure")


def load_treatments(boundaries: gpd.GeoDataFrame, lgus: pd.DataFrame) -> pd.DataFrame:
    """Completed DPWH flood-control contracts located in a town: psgc, intervention_type, completion_year."""
    dpwh = pd.read_parquet(
        cfg.DPWH_PATH,
        columns=["contract_id", "infra_sector", "status", "description", "completion_date", "latitude", "longitude",
                 "has_valid_coords"],
    )
    done = dpwh[
        (dpwh["infra_sector"] == "Flood Control & Drainage")
        & (dpwh["status"] == "Completed")
        & dpwh["has_valid_coords"].fillna(False).astype(bool)
    ].copy()
    done["completion_year"] = pd.to_datetime(done["completion_date"], errors="coerce").dt.year
    done = done.dropna(subset=["completion_year"])
    done["intervention_type"] = done["description"].map(classify_contract)

    points = gpd.GeoDataFrame(done, geometry=gpd.points_from_xy(done["longitude"], done["latitude"]), crs="EPSG:4326")
    joined = gpd.sjoin(points, boundaries[["adm3_pcode", "geometry"]], how="inner", predicate="within")
    joined = joined.merge(lgus[["boundary_pcode", "psgc"]], left_on="adm3_pcode", right_on="boundary_pcode")
    out = pd.DataFrame(joined[["psgc", "intervention_type", "completion_year"]])
    out["completion_year"] = out["completion_year"].astype(int)
    return out


# ---------------------------------------------------------------- estimation


def _demean(frame: pd.DataFrame, columns: list[str], groups: list[str], tol: float = 1e-10) -> pd.DataFrame:
    """Absorb several sets of fixed effects by alternating projections (method of Guimaraes and Portugal)."""
    values = frame[columns].astype(float).copy()
    for _ in range(500):
        before = values.to_numpy().copy()
        for group in groups:
            values = values - values.groupby(frame[group]).transform("mean")
        if np.max(np.abs(values.to_numpy() - before)) < tol:
            break
    return values


def _cluster_ols(y: np.ndarray, x: np.ndarray, clusters: pd.Series, absorbed_df: int):
    """OLS on demeaned data with cluster-robust (CR1) covariance."""
    xtx_inv = np.linalg.pinv(x.T @ x)
    beta = xtx_inv @ x.T @ y
    resid = y - x @ beta
    meat = np.zeros((x.shape[1], x.shape[1]))
    codes = pd.factorize(clusters)[0]
    for c in np.unique(codes):
        score = x[codes == c].T @ resid[codes == c]
        meat += np.outer(score, score)
    n, k, g = len(y), x.shape[1], len(np.unique(codes))
    correction = (g / (g - 1)) * ((n - 1) / max(n - k - absorbed_df, 1))
    return beta, correction * xtx_inv @ meat @ xtx_inv, g


def _chi2_sf(stat: float, df: int) -> float:
    """Upper tail of the chi-square distribution for small integer df (no scipy dependency)."""
    if df % 2 == 0:
        term = total = 1.0
        for k in range(1, df // 2):
            term *= (stat / 2) / k
            total += term
        return math.exp(-stat / 2) * total
    total = math.erfc(math.sqrt(stat / 2))
    term = math.sqrt(2 * stat / math.pi) * math.exp(-stat / 2)
    for k in range(1, (df + 1) // 2):
        total += term
        term *= stat / (2 * k + 1)
    return total


def _build_stack(panel: pd.DataFrame, first_year: pd.Series) -> pd.DataFrame:
    """Stack one sub-experiment per cohort; drop cohorts without both treated and control towns."""
    stacks = []
    lo, hi = min(OUTCOME_YEARS), max(OUTCOME_YEARS)
    for cohort in range(lo + 2, hi - POST_YEARS + 1):  # need >= 2 pre-years and the full post window
        window = panel[panel["year"].between(cohort - PRE_YEARS, cohort + POST_YEARS)]
        first = window["psgc"].map(first_year)
        treated = first == cohort
        control = first.isna() | (first > cohort + POST_YEARS)
        sub = window[treated | control].assign(stack=cohort, treated=treated[treated | control].astype(int))
        if sub["treated"].any() and (sub["treated"] == 0).any():
            stacks.append(sub)
    if not stacks:
        return pd.DataFrame()
    stack = pd.concat(stacks, ignore_index=True)
    stack["event_time"] = stack["year"] - stack["stack"]
    stack["unit"] = stack["stack"].astype(str) + ":" + stack["psgc"]
    stack["cell"] = stack["stack"].astype(str) + ":" + stack["province"] + ":" + stack["year"].astype(str)
    # Keep provinces that have both treated and control towns in that stack; others carry no comparison.
    mixed = stack.groupby(["stack", "province"])["treated"].transform(lambda s: 0 < s.mean() < 1)
    return stack[mixed].reset_index(drop=True)


@dataclass(frozen=True)
class Estimate:
    effect: float  # coefficient on log(1 + affected families)
    ci_low: float
    ci_high: float
    n_treated_towns: int
    n_control_towns: int
    pretrend_p: float | None
    event_study: list[dict]


def estimate_effect(panel: pd.DataFrame, first_year: pd.Series, outcome: str = "affected_families") -> Estimate | None:
    stack = _build_stack(panel, first_year)
    if stack.empty:
        return None
    stack["y"] = np.log1p(stack[outcome])
    stack["did"] = stack["treated"] * (stack["event_time"] >= 0)
    leads_lags = [e for e in range(-PRE_YEARS, POST_YEARS + 1) if e != -1]
    for e in leads_lags:
        stack[f"es_{e}"] = stack["treated"] * (stack["event_time"] == e)
    absorbed = stack["unit"].nunique() + stack["cell"].nunique()

    demeaned = _demean(stack, ["y", "did"] + [f"es_{e}" for e in leads_lags], ["unit", "cell"])
    y = demeaned["y"].to_numpy()
    beta, cov, _ = _cluster_ols(y, demeaned[["did"]].to_numpy(), stack["province"], absorbed)
    se = math.sqrt(cov[0, 0])

    es_cols = [f"es_{e}" for e in leads_lags]
    es_beta, es_cov, _ = _cluster_ols(y, demeaned[es_cols].to_numpy(), stack["province"], absorbed)
    lead_idx = [i for i, e in enumerate(leads_lags) if e < -1]
    pretrend_p = None
    lead_b = es_beta[lead_idx]
    lead_v = es_cov[np.ix_(lead_idx, lead_idx)]
    if len(lead_idx) and np.linalg.matrix_rank(lead_v) == len(lead_idx):
        wald = float(lead_b @ np.linalg.inv(lead_v) @ lead_b)
        pretrend_p = _chi2_sf(wald, len(lead_idx))
    event_study = [{"event_time": -1, "effect_pct": 0.0, "ci_low_pct": 0.0, "ci_high_pct": 0.0}] + [
        {
            "event_time": e,
            "effect_pct": _pct(es_beta[i]),
            "ci_low_pct": _pct(es_beta[i] - 1.96 * math.sqrt(es_cov[i, i])),
            "ci_high_pct": _pct(es_beta[i] + 1.96 * math.sqrt(es_cov[i, i])),
        }
        for i, e in enumerate(leads_lags)
    ]
    towns = stack.drop_duplicates(["stack", "psgc"])
    return Estimate(
        effect=float(beta[0]),
        ci_low=float(beta[0] - 1.96 * se),
        ci_high=float(beta[0] + 1.96 * se),
        n_treated_towns=int(towns["treated"].sum()),
        n_control_towns=int((towns["treated"] == 0).sum()),
        pretrend_p=pretrend_p,
        event_study=sorted(event_study, key=lambda r: r["event_time"]),
    )


def _pct(log_effect: float) -> float:
    return round((math.exp(log_effect) - 1) * 100, 1)


def verdict(estimate: Estimate | None) -> str:
    """reduction / no-change / insufficient, matching the frontend EvidenceChip."""
    if estimate is None or estimate.n_treated_towns < MIN_TREATED_TOWNS:
        return "insufficient"
    if estimate.pretrend_p is not None and estimate.pretrend_p < PRETREND_ALPHA:
        return "insufficient"
    return "reduction" if estimate.ci_high < 0 else "no-change"


def build_impact_estimates(panel: pd.DataFrame, treatments: pd.DataFrame) -> pd.DataFrame:
    """One row per intervention type (plus all flood works pooled)."""
    groups = {ALL_TYPES: treatments, **dict(tuple(treatments.groupby("intervention_type")))}
    rows = []
    for intervention_type, projects in groups.items():
        first_year = projects.groupby("psgc")["completion_year"].min()
        estimate = estimate_effect(panel, first_year)
        result = verdict(estimate)
        reason = None
        if estimate is None or estimate.n_treated_towns < MIN_TREATED_TOWNS:
            reason = f"Fewer than {MIN_TREATED_TOWNS} towns with a first completed project in the study window."
        elif estimate.pretrend_p is not None and estimate.pretrend_p < PRETREND_ALPHA:
            reason = "Treated and comparison towns already differed before completion (pre-trend test failed)."
        rows.append(
            {
                "intervention_type": intervention_type,
                "verdict": result,
                "verdict_reason": reason,
                "effect_pct": None if estimate is None else _pct(estimate.effect),
                "ci_low_pct": None if estimate is None else _pct(estimate.ci_low),
                "ci_high_pct": None if estimate is None else _pct(estimate.ci_high),
                "n_treated_towns": 0 if estimate is None else estimate.n_treated_towns,
                "n_control_towns": 0 if estimate is None else estimate.n_control_towns,
                "pretrend_p": None if estimate is None or estimate.pretrend_p is None else round(estimate.pretrend_p, 3),
                "event_study": [] if estimate is None else estimate.event_study,
                "outcome": "Families affected by typhoons and monsoon floods (log scale)",
                "window": f"{PRE_YEARS} years before to {POST_YEARS} years after first completion",
                "method": METHOD,
                "limits": LIMITS,
                "sources": SOURCES,
            }
        )
    return pd.DataFrame(rows)


def build_lgu_impacts(panel: pd.DataFrame, treatments: pd.DataFrame) -> pd.DataFrame:
    """Per-LGU yearly outcomes plus DPWH flood-control completions, for the descriptive 'own history' chart."""
    completions = treatments.groupby(["psgc", "completion_year"]).size().rename("projects_completed").reset_index()
    out = panel.merge(
        completions.rename(columns={"completion_year": "year"}), on=["psgc", "year"], how="left"
    ).fillna({"projects_completed": 0})
    columns = ["psgc", "year", "affected_families", "houses_damaged", "projects_completed"]
    return out[columns].astype({"affected_families": "int64", "houses_damaged": "int64", "projects_completed": "int64"})
