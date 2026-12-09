"""Potential beneficiaries: how many people the plan's measures could protect or serve (Learn tab, advisory §4).

These are potential counts from census and hazard maps, never people reached. Structural works count the
residents living in medium or high hazard zones where that count exists (NOAH 100-year flood x Meta 2020
population, Metro Manila pilot); elsewhere the LGU's whole population is shown as an upper bound. Non-structural
measures (early warning, evacuation, drills) serve everyone, with people below the poverty line as a priority
group. Sub-groups use the LGU's rates applied to the people counted, so they are estimates and are rounded.
"""

from collections.abc import Mapping
from typing import Any

from app.domain.risk_basis import HAZARD_NAMES, RiskBasis
from app.schemas.advise import BeneficiariesOut, BeneficiaryGroup

ROUND_TO = 100  # estimates are rounded so they do not look more precise than they are

FLOOD_ZONE_CLASSES = ("c1", "c2", "c3")  # NOAH low / medium / high
MEDIUM_HIGH = ("c2", "c3")


def _round(value: float | None) -> int | None:
    return None if value is None else int(round(value / ROUND_TO) * ROUND_TO)


def _num(lgu: Mapping[str, Any], key: str) -> float | None:
    value = lgu.get(key)
    return None if value is None else float(value)


def _poor(people: float | None, lgu: Mapping[str, Any]) -> int | None:
    """People below the poverty line, at the LGU's poverty incidence (PSA 2021)."""
    incidence = _num(lgu, "poverty_incidence_2021")
    return None if people is None or incidence is None else _round(people * incidence / 100)


def _flood_zone_counts(lgu: Mapping[str, Any]) -> dict[str, float | None] | None:
    """Residents per 100-year flood class (Metro Manila exposure table); None elsewhere."""
    counts = {c: _num(lgu, f"ex_f100_pop_{c}") for c in FLOOD_ZONE_CLASSES}
    return None if counts["c2"] is None and counts["c3"] is None else counts


def _medium_high(counts: Mapping[str, float | None]) -> float:
    return sum(counts[c] or 0 for c in MEDIUM_HIGH)


def flood_zone_residents(lgu: Mapping[str, Any]) -> int | None:
    """Residents in medium or high 100-year flood zones, rounded; None outside Metro Manila."""
    counts = _flood_zone_counts(lgu)
    return None if counts is None else _round(_medium_high(counts))


def _flood_zone(lgu: Mapping[str, Any]) -> BeneficiaryGroup | None:
    """Residents in medium or high 100-year flood zones (Metro Manila exposure table)."""
    counts = _flood_zone_counts(lgu)
    if counts is None:
        return None
    in_zone = _medium_high(counts)
    any_zone = sum(v or 0 for v in counts.values())
    # Older people and under-5s are counted across all flood classes; keep the medium/high share of them.
    medium_high_share = in_zone / any_zone if any_zone else 0.0
    older, under5 = _num(lgu, "ex_f100_eld_exposed"), _num(lgu, "ex_f100_kid_exposed")
    return BeneficiaryGroup(
        hazard="flood",
        label="Flood works",
        people=_round(in_zone) or 0,
        measure="in_zone",
        older_people=_round(older * medium_high_share) if older is not None else None,
        under5=_round(under5 * medium_high_share) if under5 is not None else None,
        poor=_poor(in_zone, lgu),
        basis="Residents in medium or high 100-year flood zones (NOAH maps x Meta 2020 population).",
    )


def _upper_bound(hazard: str, lgu: Mapping[str, Any], basis: RiskBasis) -> BeneficiaryGroup:
    """No count of people in zones here: the whole population is the ceiling, with the land share for context."""
    population = _num(lgu, "population_2020")
    reading = next((r for r in basis.readings if r.hazard == hazard), None)
    context = f" For scale, {reading.fact}." if reading else ""
    name = HAZARD_NAMES[hazard]  # type: ignore[index]
    return BeneficiaryGroup(
        hazard=hazard,  # type: ignore[arg-type]
        label=f"{name[0].upper()}{name[1:]} works",
        people=int(population or 0),
        measure="lgu_population",
        older_people=None,
        under5=None,
        poor=_poor(population, lgu),
        basis=f"Upper bound: the whole population (PSA 2020). There is no count of residents in {name} zones here yet.{context}",
    )


def _whole_population(lgu: Mapping[str, Any]) -> BeneficiaryGroup:
    population = _num(lgu, "population_2020")
    households = _num(lgu, "households")
    # Meta 2020 age groups exist for the Metro Manila pilot only; rescale them to the census total.
    meta_total = _num(lgu, "meta_pop")
    scale = population / meta_total if population and meta_total else None
    older, under5 = _num(lgu, "meta_elderly"), _num(lgu, "meta_under5")
    return BeneficiaryGroup(
        hazard=None,
        label="Non-structural measures",
        people=int(population or 0),
        measure="lgu_population",
        older_people=_round(older * scale) if older is not None and scale else None,
        under5=_round(under5 * scale) if under5 is not None and scale else None,
        poor=_poor(population, lgu),
        basis=(
            "Early warning, evacuation readiness and drills serve the whole population (PSA 2020"
            + (f", {int(households):,} households" if households else "")
            + "). People below the poverty line are a priority group."
        ),
    )


def potential_beneficiaries(lgu: Mapping[str, Any], basis: RiskBasis) -> BeneficiariesOut:
    structural = []
    for hazard in basis.hazards_used:
        group = _flood_zone(lgu) if hazard == "flood" else None
        structural.append(group or _upper_bound(hazard, lgu, basis))
    return BeneficiariesOut(
        structural=structural,
        non_structural=_whole_population(lgu),
        caveat=(
            "Potential beneficiaries, not people reached: who lives where the measures would apply. "
            "Sub-groups use this LGU's rates (PSA 2021 poverty incidence) and are rounded to the nearest 100."
        ),
    )
