"""EVALUATE: hazard, exposure, vulnerability and the risk-vs-spending gap (design doc §2.3)."""

from typing import Any

import pandas as pd

from app.schemas.lgu import ProjectYear, ScoreItem

# (column, label, unit, quintile column) — quintile scores are 1 (low) to 5 (high) nationally.
SENSITIVITY = [
    ("poverty_incidence_2021", "Poverty incidence, 2021", "%", "poverty_incidence_2021_q"),
    ("age_dependency", "Age dependency ratio", "per 100", "age_dependency_q"),
    ("household_size", "Average household size", "persons", "household_size_q"),
    ("mobility_difficulty_pct", "Difficulty walking or climbing", "% of 5+", "mobility_difficulty_pct_q"),
    ("poor_walls_pct", "Homes with light or makeshift walls", "%", "poor_walls_pct_q"),
    ("poor_roofs_pct", "Homes with light or makeshift roofs", "%", "poor_roofs_pct_q"),
]
ADAPTIVE_CAPACITY = [
    ("improved_sanitation_pct", "Improved sanitation", "% of households", "improved_sanitation_pct_q"),
    ("improved_water_pct", "Improved drinking water", "% of households", "improved_water_pct_q"),
    ("ari_per_capita", "Regular income per person", "PHP", "ari_per_capita_q"),
    ("own_source_share_pct", "Own-source revenue share", "%", "own_source_share_pct_q"),
]
HAZARD = [
    ("hz_flood100_c3_pct", "High flood hazard (100-yr)", "% of land"),
    ("hz_flood100_c2_pct", "Medium flood hazard (100-yr)", "% of land"),
    ("hz_flood25_c3_pct", "High flood hazard (25-yr)", "% of land"),
    ("hz_flood5_c3_pct", "High flood hazard (5-yr)", "% of land"),
    ("hz_landslide_c3_pct", "High landslide hazard", "% of land"),
    ("hz_ssa4_c3_pct", "High storm surge (SSA 4)", "% of land"),
]
EXPOSURE = [
    ("ex_f100_exposed_pct", "People in medium or high flood areas (100-yr)", "%"),
    ("ex_f100_pop_c3", "People in high flood areas (100-yr)", "persons"),
    ("ex_f100_eld_exposed", "Older people (60+) exposed", "persons"),
    ("ex_f100_kid_exposed", "Children under 5 exposed", "persons"),
]


def _int(value: Any) -> int | None:
    return None if value is None else int(value)


def score_items(lgu: dict[str, Any], spec: list[tuple]) -> list[ScoreItem]:
    items = []
    for column, label, unit, *quintile in spec:
        q = lgu.get(quintile[0]) if quintile else None
        items.append(ScoreItem(key=column, label=label, value=lgu.get(column), unit=unit, score_1_to_5=_int(q)))
    return items


def projects_by_year(projects: pd.DataFrame) -> list[ProjectYear]:
    if projects.empty:
        return []
    grouped = projects.groupby("completion_year").agg(n_projects=("contract_id", "size"), total_cost=("cost", "sum"))
    return [
        ProjectYear(completion_year=int(year), n_projects=int(row.n_projects), total_cost=float(row.total_cost))
        for year, row in grouped.iterrows()
    ]
