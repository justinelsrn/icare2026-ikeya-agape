"""Choropleth metrics: one registry so the frontend's metric switcher and the API stay in sync.

Every metric returns a value and a 1-5 class per LGU. Classes always read "5 = most concern", so the
legend and colour ramp never flip between metrics. Adding a metric means adding one `Metric` to `METRICS`.
"""

from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Literal

import numpy as np
import pandas as pd

from app.core import policy
from app.domain import sources
from app.schemas.common import Source
from app.schemas.map import ClassRange, MetricInfo, MetricValue

Coverage = Literal["all", "ncr"]


@dataclass(frozen=True)
class Metric:
    key: str
    label: str
    unit: str | None
    description: str
    column: str
    yearly: bool  # True: read from lgu_finance for one fiscal year; False: static column on lgus
    sources: tuple[Source, ...]
    coverage: Coverage = "all"
    # How the 1-5 class is set, in order of precedence:
    class_column: str | None = None  # precomputed class column on the same table
    regional_class_column: str | None = None  # extra class within Metro Manila, shown beside the national one
    class_map: Mapping[str, int] = field(default_factory=dict)  # category -> class (value becomes the class)
    low_is_concern: bool = False  # otherwise quintiles of the value; True when a low value is the worry
    # Fixed bands instead of quintiles: (min, max) per class 1..5, None = open-ended. Edges belong to the middle band.
    bands: tuple[tuple[float | None, float | None], ...] = ()
    listed: bool = True  # False: still served by /map/metrics/{key}, but left out of the switcher list

    def info(self, finance_years: list[int]) -> MetricInfo:
        return MetricInfo(
            key=self.key, label=self.label, unit=self.unit, description=self.description,
            coverage=self.coverage, years=finance_years if self.yearly else [], sources=list(self.sources),
            low_is_concern=self.low_is_concern, fixed_bands=bool(self.bands),
        )


FINANCE_SOURCES = (sources.BLGF,)
HAZARD_SOURCES = (sources.NOAH, sources.META)
VULNERABILITY_SOURCES = (sources.CENSUS, sources.POVERTY, sources.BLGF)

# Disaster-fund share bands, class 1 (least concern) to 5. Most LGUs budget near 5%, so yearly quintiles were only
# ~0.1 points wide; fixed bands read the same every year. The middle band is the 5% check's "at the floor".
_AT_FLOOR = (policy.LDRRMF_FLOOR_PCT - policy.AT_FLOOR_BAND_PP, policy.LDRRMF_FLOOR_PCT + policy.AT_FLOOR_BAND_PP)
SHARE_BANDS = (
    (policy.SHARE_BAND_HIGH_PCT, None),
    (_AT_FLOOR[1], policy.SHARE_BAND_HIGH_PCT),
    _AT_FLOOR,
    (policy.SHARE_BAND_LOW_PCT, _AT_FLOOR[0]),
    (None, policy.SHARE_BAND_LOW_PCT),
)

METRICS: dict[str, Metric] = {
    m.key: m
    for m in [
        Metric(
            "compliance", "5% floor check", None,
            "LDRRMF vs 5% of Annual Regular Income: 1 above (> 5.25%), 3 at the floor (4.75-5.25%), 5 below (< 4.75%).",
            "check_floor", yearly=True, sources=FINANCE_SOURCES, class_map={"above": 1, "at_floor": 3, "below": 5},
        ),
        Metric(
            "ldrrmf_share", "Disaster-fund share", "% of regular income",
            "LDRRMF appropriation as a share of Annual Regular Income. Rule: at least 5%. Fixed bands: "
            "> 6% least concern, 5.25-6%, 4.75-5.25% at the floor, 4-4.75%, < 4% most concern.",
            "ldrrmf_share_ari_pct", yearly=True, sources=FINANCE_SOURCES, low_is_concern=True, bands=SHARE_BANDS,
        ),
        Metric(
            "fund70_utilization", "70% fund spent", "% of appropriation",
            "Share of the 70% mitigation and preparedness fund spent in the year.",
            "fund70_utilization_pct", yearly=True, sources=FINANCE_SOURCES, low_is_concern=True,
        ),
        Metric(
            "unspent", "Unspent LDRRMF", "PHP",
            "LDRRMF appropriated but not spent in the year.",
            "unspent", yearly=True, sources=FINANCE_SOURCES,
        ),
        Metric(
            "vulnerability", "Vulnerability", "index",
            "Sensitivity and lack of adaptive capacity, ranked nationally.",
            "vuln_raw", yearly=False, sources=VULNERABILITY_SOURCES, class_column="vulnerability_class",
            regional_class_column="vulnerability_class_within_region",
        ),
        Metric(
            "hazard", "Flood hazard", "% of land area",
            "Share of land in medium or high flood hazard (NOAH 100-year map). "
            "Blank where no NOAH flood map covers the LGU.",
            "hazard_medhigh_pct", yearly=False, sources=HAZARD_SOURCES, class_column="hazard_class",
        ),
        Metric(
            "exposure", "Flood exposure", "% of population",
            "Share of people living in medium or high flood hazard.",
            "exposed_medhigh_pct", yearly=False, sources=HAZARD_SOURCES, coverage="ncr", class_column="exposure_class",
        ),
        Metric(
            "risk", "Risk (H x E x V)", "index",
            "Hazard x exposure x vulnerability, ranked among NCR LGUs.",
            "risk_raw", yearly=False, sources=HAZARD_SOURCES + VULNERABILITY_SOURCES, coverage="ncr",
            class_column="risk_class",
        ),
        Metric(
            "gap", "Risk vs spending gap", "-100 to 100",
            "Need minus spending effort among peers. Exploratory indicator.",
            "gap_score", yearly=False, sources=VULNERABILITY_SOURCES + (sources.NOAH,),
            listed=False,  # dropped from the app (Dec 7): see README known limitations
        ),
    ]
}


def _quintile_class(values: pd.Series, low_is_concern: bool) -> pd.Series:
    """1-5 by quintile of rank; 5 = most concern."""
    ranks = values.rank(method="first", pct=True, ascending=not low_is_concern)
    return np.ceil(ranks * 5).clip(1, 5)


def _band_class(values: pd.Series, bands: tuple[tuple[float | None, float | None], ...]) -> pd.Series:
    """Class 1..5 from fixed bands. The middle band keeps both edges, like the 5% check's at-floor band."""
    middle_low, middle_high = bands[2]
    return pd.Series(
        np.select(
            [values > bands[0][0], values > middle_high, values >= middle_low, values >= bands[3][0]],
            [1, 2, 3, 4],
            default=5,
        ),
        index=values.index,
    ).where(values.notna())


def metric_values(metric: Metric, frame: pd.DataFrame) -> list[MetricValue]:
    """One value and class per LGU in `frame` (lgus, or lgu_finance filtered to one year); missing values dropped."""
    frame = frame.dropna(subset=[metric.column])
    if metric.class_map:
        classes = frame[metric.column].map(metric.class_map)
        values = classes
    else:
        values = pd.to_numeric(frame[metric.column], errors="coerce")
        if metric.class_column:
            classes = frame[metric.class_column]
        elif metric.bands:
            classes = _band_class(values, metric.bands)
        else:
            classes = _quintile_class(values, metric.low_is_concern)
    return [
        MetricValue(
            psgc=psgc,
            value=None if pd.isna(v) else round(float(v), 4),
            score_class=None if pd.isna(c) else int(c),
        )
        for psgc, v, c in zip(frame["psgc"], values, classes)
    ]


def regional_classes(metric: Metric, frame: pd.DataFrame) -> dict[str, int]:
    """PSGC -> class within Metro Manila; empty for metrics without one."""
    if metric.regional_class_column is None:
        return {}
    classes = frame.set_index("psgc")[metric.regional_class_column].dropna()
    return {psgc: int(c) for psgc, c in classes.items()}


def listed_metrics() -> list[Metric]:
    """Metrics offered in the map switcher."""
    return [m for m in METRICS.values() if m.listed]


def class_counts(values: list[MetricValue], total_lgus: int) -> dict[str, int]:
    counts = {str(c): 0 for c in range(1, 6)}
    for item in values:
        if item.score_class is not None:
            counts[str(item.score_class)] += 1
    counts["not_assessed"] = total_lgus - sum(counts.values())
    return counts


def class_ranges(metric: Metric, values: list[MetricValue]) -> dict[str, ClassRange]:
    """Value range of each class, so the legend can say what a class means (e.g. "4-4.75%"). Empty for categories."""
    if metric.class_map:
        return {}
    if metric.bands:
        return {str(c): ClassRange(min=lo, max=hi) for c, (lo, hi) in enumerate(metric.bands, start=1)}
    by_class: dict[int, list[float]] = {}
    for item in values:
        if item.score_class is not None and item.value is not None:
            by_class.setdefault(item.score_class, []).append(item.value)
    return {str(c): ClassRange(min=min(v), max=max(v)) for c, v in sorted(by_class.items())}
