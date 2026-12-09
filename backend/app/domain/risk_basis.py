"""Risk basis for the Learn tab: which hazards apply, and how the 70% fund is split (design doc A7).

The split comes from a rule table, not a formula: the row is the worst hazard the plan covers (people in
flood zones for the Metro Manila pilot, share of land in hazard zones elsewhere), the column is vulnerability.
Every number traces to a class in the LGU table (VULNERABILITY_METHOD.md), the national hazard table and the
table below. Risk never changes the peso total: the recommended LDRRMF stays the higher of the proposal and
the 5% floor.
"""

from bisect import bisect_right
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Literal

from app.domain.formatting import pct

Hazard = Literal["flood", "landslide", "storm_surge"]
HazardsSource = Literal["user", "data", "default"]
Band = Literal["low", "medium", "high"]

HAZARDS: tuple[Hazard, ...] = ("flood", "landslide", "storm_surge")
HAZARD_NAMES: dict[Hazard, str] = {"flood": "flood", "landslide": "landslide", "storm_surge": "storm surge"}

# NOAH layer per hazard, first available wins. Flood uses the 100-year map, storm surge the worst advisory (SSA 4).
HAZARD_LAYERS: dict[Hazard, tuple[str, ...]] = {
    "flood": ("flood100",),
    "landslide": ("landslide",),
    "storm_surge": ("ssa4", "ssa3", "ssa2", "ssa1"),
}
LAYER_LABELS = {
    "flood100": "100-year flood",
    "landslide": "landslide",
    **{f"ssa{n}": f"storm surge (SSA {n})" for n in range(1, 5)},
}

# Same fixed cut-offs as the Metro Manila hazard and exposure classes (VULNERABILITY_METHOD.md):
# <10 / 10-20 / 20-35 / 35-50 / >50 % in medium or high zones -> class 1-5.
CLASS_CUTOFFS_PCT = (10.0, 20.0, 35.0, 50.0)
SUGGEST_MIN_CLASS = 2      # a hazard is pre-ticked when at least 10% of land (or people) is in medium/high zones
HIGH_VULNERABILITY_MIN = 4
DEFAULT_HAZARDS: list[Hazard] = ["flood"]
DEFAULT_BAND: Band = "medium"  # no hazard data for the hazards in the plan

PREVENTION = "Prevention and mitigation"
PREPAREDNESS = "Preparedness"
REHABILITATION = "Rehabilitation and recovery"

# Shares of the 70% fund (%), by hazard band and whether vulnerability is high (class 4-5).
# More hazard moves money to prevention and mitigation (works that protect exposed people and assets);
# higher vulnerability keeps more in preparedness (early warning, evacuation, prepositioned relief).
# Rehabilitation and recovery is fixed. The two templates used before are cells of this table:
# high hazard + high vulnerability = 45/35/20, medium + high vulnerability = 35/45/20.
SPLIT_TABLE: dict[tuple[Band, bool], tuple[float, float, float]] = {
    ("low", False): (30.0, 50.0, 20.0),
    ("low", True): (25.0, 55.0, 20.0),
    ("medium", False): (40.0, 40.0, 20.0),
    ("medium", True): (35.0, 45.0, 20.0),
    ("high", False): (50.0, 30.0, 20.0),
    ("high", True): (45.0, 35.0, 20.0),
}
BAND_CLASSES: dict[Band, str] = {"low": "1-2", "medium": "3", "high": "4-5"}


@dataclass(frozen=True)
class HazardReading:
    hazard: Hazard
    hazard_class: int
    medhigh_pct: float
    measure: Literal["people", "land"]
    layer: str

    @property
    def fact(self) -> str:
        """E.g. '41% of residents live in medium or high 100-year flood zones'."""
        zone = f"medium or high {LAYER_LABELS.get(self.layer, self.layer)} zones"
        share = "under 1%" if 0 < self.medhigh_pct < 1 else pct(self.medhigh_pct, 0)
        if self.measure == "people":
            return f"{share} of residents live in {zone}"
        return f"{share} of land is in {zone}"


@dataclass(frozen=True)
class Vulnerability:
    """National class, plus the class within Metro Manila for its LGUs (all class 1 nationally, so the national
    class cannot tell them apart)."""

    national: int | None
    within_region: int | None  # Metro Manila LGUs only

    @property
    def scope(self) -> Literal["national", "metro_manila"]:
        return "national" if self.within_region is None else "metro_manila"

    @property
    def applied(self) -> int | None:
        """The class the rules use."""
        return self.national if self.within_region is None else self.within_region

    @property
    def text(self) -> str:
        if self.applied is None:
            return "vulnerability is not assessed"
        if self.within_region is None:
            return f"vulnerability is class {self.national} of 5 nationally"
        national = "" if self.national is None else f" (class {self.national} nationally)"
        return f"vulnerability is class {self.within_region} of 5 within Metro Manila{national}"


@dataclass(frozen=True)
class Split:
    shares: dict[str, float]  # thematic area -> % of the 70% fund
    band: Band
    high_vulnerability: bool
    rule: str
    reason: str


@dataclass(frozen=True)
class RiskBasis:
    readings: list[HazardReading]
    hazards_suggested: list[Hazard]
    hazards_used: list[Hazard]
    hazards_source: HazardsSource
    driver: HazardReading | None
    vulnerability: Vulnerability
    sensitivity_class: int | None
    adaptive_capacity_class: int | None
    risk_class: int | None
    split: Split


def reading_for(basis: "RiskBasis", hazards: list[str]) -> HazardReading | None:
    """The worst reading among `hazards` (e.g. the hazards an intervention addresses)."""
    readings = [r for r in basis.readings if r.hazard in hazards]
    return max(readings, key=lambda r: (r.hazard_class, r.medhigh_pct), default=None)


def hazard_class(medhigh_pct: float) -> int:
    return bisect_right(CLASS_CUTOFFS_PCT, medhigh_pct) + 1


def _int(value: Any) -> int | None:
    return None if value is None else int(value)


def _medhigh(row: Mapping[str, Any], prefix: str) -> float | None:
    medium, high = row.get(f"{prefix}_c2_pct"), row.get(f"{prefix}_c3_pct")
    if medium is None and high is None:
        return None
    return float(medium or 0) + float(high or 0)


def hazard_readings(lgu: Mapping[str, Any], national: Mapping[str, Any] | None) -> list[HazardReading]:
    """One reading per hazard with data. Metro Manila flood uses people exposed (the pilot's exposure class);
    everything else uses land share, from the national table first and the Metro Manila table (hz_*) second."""
    readings = []
    for hazard in HAZARDS:
        if hazard == "flood" and lgu.get("exposure_class") is not None and lgu.get("exposed_medhigh_pct") is not None:
            readings.append(
                HazardReading(hazard, int(lgu["exposure_class"]), float(lgu["exposed_medhigh_pct"]), "people", "flood100")
            )
            continue
        for layer in HAZARD_LAYERS[hazard]:
            share = _medhigh(national, layer) if national else None
            if share is None:
                share = _medhigh(lgu, f"hz_{layer}")
            if share is not None:
                readings.append(HazardReading(hazard, hazard_class(share), share, "land", layer))
                break
    return readings


def suggest_hazards(readings: list[HazardReading]) -> tuple[list[Hazard], HazardsSource]:
    """Every hazard whose maps show class 2 or more; flood when none does (or no map covers the LGU)."""
    suggested = [r.hazard for r in readings if r.hazard_class >= SUGGEST_MIN_CLASS]
    return (suggested, "data") if suggested else (list(DEFAULT_HAZARDS), "default")


def _band(hazard_class_value: int) -> Band:
    return "low" if hazard_class_value <= 2 else "medium" if hazard_class_value == 3 else "high"


def choose_split(driver: HazardReading | None, vulnerability: Vulnerability) -> Split:
    band = _band(driver.hazard_class) if driver else DEFAULT_BAND
    high_vuln = vulnerability.applied is not None and vulnerability.applied >= HIGH_VULNERABILITY_MIN
    prevention, preparedness, rehabilitation = SPLIT_TABLE[(band, high_vuln)]
    shares = {PREVENTION: prevention, PREPAREDNESS: preparedness, REHABILITATION: rehabilitation}

    measure = "exposure" if driver and driver.measure == "people" else "hazard"
    vuln_label = "4-5" if high_vuln else "1-3"
    rule = f"Rule table A7: {measure} class {BAND_CLASSES[band]} x vulnerability {vuln_label}"

    if driver:
        hazard_text = f"{driver.fact} ({HAZARD_NAMES[driver.hazard]} {measure} class {driver.hazard_class} of 5)"
    else:
        hazard_text = "no hazard map covers the hazards in this plan, so the middle row is used"
    reason = (
        f"Prevention and mitigation gets {prevention:g}% of the 70% fund because {hazard_text}. "
        f"Preparedness gets {preparedness:g}% because {vulnerability.text}"
        f"{': higher vulnerability keeps more for early warning, evacuation and relief' if high_vuln else ''}. "
        f"Rehabilitation and recovery stays at {rehabilitation:g}%."
    )
    return Split(shares, band, high_vuln, rule, reason)


def build_risk_basis(
    lgu: Mapping[str, Any], national_hazard: Mapping[str, Any] | None, requested: list[Hazard] | None
) -> RiskBasis:
    readings = hazard_readings(lgu, national_hazard)
    suggested, suggested_source = suggest_hazards(readings)
    hazards, source = (list(dict.fromkeys(requested)), "user") if requested else (suggested, suggested_source)
    in_plan = [r for r in readings if r.hazard in hazards]
    # The worst band in the plan sets the row. Within a band, people in zones explain it better than land share.
    band_rank = {"low": 0, "medium": 1, "high": 2}
    driver = max(
        in_plan,
        key=lambda r: (band_rank[_band(r.hazard_class)], r.measure == "people", r.hazard_class, r.medhigh_pct),
        default=None,
    )

    vulnerability = Vulnerability(
        national=_int(lgu.get("vulnerability_class")),
        within_region=_int(lgu.get("vulnerability_class_within_region")),
    )

    return RiskBasis(
        readings=readings,
        hazards_suggested=suggested,
        hazards_used=hazards,
        hazards_source=source,
        driver=driver,
        vulnerability=vulnerability,
        sensitivity_class=_int(lgu.get("sensitivity_class")),
        adaptive_capacity_class=_int(lgu.get("adaptive_capacity_class")),
        risk_class=_int(lgu.get("risk_class")),
        split=choose_split(driver, vulnerability),
    )
