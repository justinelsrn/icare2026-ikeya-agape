"""Which non-structural DRRM items to put first for an LGU, and why (design doc A8b).

Each item has one trigger on the risk basis or on named vulnerability indicators (national quintile scores
1-5 from VULNERABILITY_METHOD.md). Items whose trigger fires are marked priority and listed first with the
reason; the rest stay as "also eligible". Still no peso amounts: there is no open cost data for them.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any

from app.domain.risk_basis import HAZARD_NAMES, RiskBasis

PREPAREDNESS = "Preparedness"
PREVENTION = "Prevention and mitigation"
WEAK_CAPACITY_MAX = 2         # adaptive capacity class 1-2 nationally (higher = more capacity)
HIGH_SENSITIVITY_MIN = 4      # sensitivity class 4-5 nationally
TOP_QUINTILE = 5
LOW_OWN_SOURCE_MAX = 2        # own-source revenue share in the bottom two quintiles

# Housing and mobility indicators that make evacuation and relief harder: (quintile column, label, value column).
EVACUATION_INDICATORS = [
    ("poor_roofs_pct_q", "homes with light or makeshift roofs", "poor_roofs_pct"),
    ("poor_walls_pct_q", "homes with light or makeshift walls", "poor_walls_pct"),
    ("mobility_difficulty_pct_q", "people with difficulty walking or climbing", "mobility_difficulty_pct"),
    ("poverty_incidence_2021_q", "poverty incidence", "poverty_incidence_2021"),
]


@dataclass(frozen=True)
class Priority:
    item: str
    thematic_area: str
    reason: str | None  # None = not a priority for this LGU, still eligible


def _vulnerability_text(basis: RiskBasis) -> str:
    among = "among Metro Manila LGUs" if basis.vulnerability_scope == "metro_manila" else "nationally"
    return f"vulnerability is class {basis.vulnerability_class} of 5 {among}"


def _weak_capacity(basis: RiskBasis) -> bool:
    return basis.adaptive_capacity_class is not None and basis.adaptive_capacity_class <= WEAK_CAPACITY_MAX


def _coping_reason(basis: RiskBasis) -> str | None:
    """High vulnerability (the split's column) or weak adaptive capacity nationally."""
    if basis.split.high_vulnerability:
        return _vulnerability_text(basis)
    if _weak_capacity(basis):
        return f"adaptive capacity is class {basis.adaptive_capacity_class} of 5 nationally"
    return None


def _early_warning(basis: RiskBasis, lgu: Mapping[str, Any]) -> str | None:
    coping = _coping_reason(basis)
    if basis.driver and basis.driver.hazard_class >= 3 and coping:
        return f"{basis.driver.fact}, and {coping}"
    return None


def _evacuation(basis: RiskBasis, lgu: Mapping[str, Any]) -> str | None:
    flagged = [
        f"{label} ({float(lgu[value]):.0f}%)" for q, label, value in EVACUATION_INDICATORS
        if lgu.get(q) == TOP_QUINTILE and lgu.get(value) is not None
    ]
    if flagged:
        return f"top fifth nationally for {', '.join(flagged)}"
    if basis.sensitivity_class is not None and basis.sensitivity_class >= HIGH_SENSITIVITY_MIN:
        return f"sensitivity is class {basis.sensitivity_class} of 5 nationally"
    if basis.driver and basis.driver.measure == "people" and basis.driver.hazard_class >= 4:
        return basis.driver.fact
    return None


def _drills(basis: RiskBasis, lgu: Mapping[str, Any]) -> str | None:
    return _coping_reason(basis)


def _mapping(basis: RiskBasis, lgu: Mapping[str, Any]) -> str | None:
    unmapped = [h for h in basis.hazards_used if h not in {r.hazard for r in basis.readings}]
    if unmapped:
        names = " and ".join(HAZARD_NAMES[h] for h in unmapped)
        return f"no NOAH map covers {names} here"
    if not any(r.measure == "people" for r in basis.readings):
        return "there is no count of people in hazard zones for this LGU"
    return None


def _risk_transfer(basis: RiskBasis, lgu: Mapping[str, Any]) -> str | None:
    own_source_q = lgu.get("own_source_share_pct_q")
    if basis.driver and basis.driver.hazard_class >= 4 and own_source_q is not None and own_source_q <= LOW_OWN_SOURCE_MAX:
        return f"{basis.driver.fact}, and own-source revenue is in the bottom two-fifths nationally"
    return None


def _training(basis: RiskBasis, lgu: Mapping[str, Any]) -> str | None:
    return _coping_reason(basis)


Trigger = Callable[[RiskBasis, Mapping[str, Any]], str | None]

# Eligible-use items (NDRRMC-DBM-DILG JMC 2013-1), each with the rule that makes it a priority.
ITEMS: list[tuple[str, str, Trigger]] = [
    ("Community early warning system (sirens, radios, SMS alerts)", PREPAREDNESS, _early_warning),
    ("Evacuation centre readiness and prepositioned relief goods", PREPAREDNESS, _evacuation),
    ("Contingency plans and annual drills", PREPAREDNESS, _drills),
    ("Local hazard and risk mapping", PREVENTION, _mapping),
    ("Risk transfer (insurance of public assets)", PREVENTION, _risk_transfer),
    ("Training of barangay DRRM committees and responders", PREPAREDNESS, _training),
]


def rank_non_structural(basis: RiskBasis, lgu: Mapping[str, Any]) -> list[Priority]:
    """Priority items first (in list order), then the rest."""
    ranked = [Priority(item, area, trigger(basis, lgu)) for item, area, trigger in ITEMS]
    return sorted(ranked, key=lambda p: p.reason is None)
