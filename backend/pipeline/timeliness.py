"""How long flood-control works take, and how often they finish by their target date (Learn tab, advisory §4).

Source: BetterGov flood-control projects, which carry the contract start date, the original target completion
date and the actual completion date. Only completed contracts are in the file, so projects still running late
are missing: shares finished late are a lower bound. Figures describe typical durations for planning; they are
not about any one project, contractor or LGU (ethics rule: structural findings only).
"""

import pandas as pd

ON_TIME_TOLERANCE_DAYS = 7   # finished within a week of the target date counts as on time
LONG_DELAY_DAYS = 30         # "more than a month late"
MIN_PROJECTS = 20            # smallest group a regional figure is published for
NATIONAL = "Philippines"


def add_durations(projects: pd.DataFrame) -> pd.DataFrame:
    """Planned days, actual days and delay (actual minus target completion) per contract."""
    start = pd.to_datetime(projects["start_date"], errors="coerce")
    target = pd.to_datetime(projects["completion_date_original"], errors="coerce")
    actual = pd.to_datetime(projects["completion_date_actual"], errors="coerce")
    out = projects.assign(
        planned_days=(target - start).dt.days,
        actual_days=(actual - start).dt.days,
        delay_days=(actual - target).dt.days,
    )
    # Drop contracts whose dates are missing or out of order (completion before start).
    valid = out["planned_days"].gt(0) & out["actual_days"].gt(0) & out["delay_days"].notna()
    return out[valid]


def _summarize(group: pd.DataFrame) -> pd.Series:
    delay = group["delay_days"]
    return pd.Series(
        {
            "n_projects": len(group),
            "planned_days_median": group["planned_days"].median(),
            "actual_days_median": group["actual_days"].median(),
            "delay_days_median": delay.median(),
            "on_time_pct": delay.le(ON_TIME_TOLERANCE_DAYS).mean() * 100,
            "late_30_pct": delay.gt(LONG_DELAY_DAYS).mean() * 100,
        }
    )


def build_timeliness(projects: pd.DataFrame, located: pd.DataFrame, lgus: pd.DataFrame) -> pd.DataFrame:
    """One row per intervention type nationally (every contract) and per region (contracts located to an LGU).

    Region names come from the LGU table, so the API can match an LGU's region directly. Regions with fewer
    than MIN_PROJECTS contracts of a type are left out; the API falls back to the national row.
    """
    timed = add_durations(projects)
    national = timed.groupby("intervention_type").apply(_summarize, include_groups=False).reset_index()
    national["region"] = NATIONAL

    regions = located[["contract_id", "psgc"]].merge(lgus[["psgc", "region"]], on="psgc")
    # The project file has its own short region labels ("Region III"); use the LGU table's names instead.
    regional_timed = timed.drop(columns="region", errors="ignore").merge(regions[["contract_id", "region"]], on="contract_id")
    regional = (
        regional_timed.groupby(["region", "intervention_type"]).apply(_summarize, include_groups=False).reset_index()
    )
    regional = regional[regional["n_projects"] >= MIN_PROJECTS]

    table = pd.concat([national, regional], ignore_index=True)
    table["n_projects"] = table["n_projects"].astype(int)
    first, last = pd.to_datetime(timed["completion_date_actual"]).agg(["min", "max"])
    table["period"] = f"completed {first:%b %Y} to {last:%b %Y}"
    table["source"] = "BetterGov flood control projects (start, target and actual completion dates)"
    return table[
        ["region", "intervention_type", "n_projects", "planned_days_median", "actual_days_median",
         "delay_days_median", "on_time_pct", "late_30_pct", "period", "source"]
    ]
