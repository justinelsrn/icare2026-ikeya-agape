"""Typical build time and on-time share per intervention type, for the LGU's region or the whole country.

Reads the `intervention_timeliness` table from the pipeline (pipeline/timeliness.py). A region row exists only
when the region has enough completed contracts of that type; otherwise the national row is used.
"""

import pandas as pd

from app.schemas.advise import TimelinessOut

NATIONAL = "Philippines"


def lookup(table: pd.DataFrame, region: str | None) -> dict[str, TimelinessOut]:
    """Intervention type -> timeliness, the region's figure where published, else the national one."""
    if table.empty:
        return {}
    result: dict[str, TimelinessOut] = {}
    # National rows first, so a region row for the same type replaces it.
    for scope, rows in (("national", table[table["region"] == NATIONAL]), ("region", table[table["region"] == region])):
        for row in rows.itertuples(index=False):
            result[row.intervention_type] = TimelinessOut(
                scope=scope,
                area="the Philippines" if scope == "national" else row.region,
                n_projects=int(row.n_projects),
                planned_days_median=float(row.planned_days_median),
                actual_days_median=float(row.actual_days_median),
                on_time_pct=float(row.on_time_pct),
                late_30_pct=float(row.late_30_pct),
                period=str(row.period),
            )
    return result
