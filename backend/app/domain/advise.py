"""IMPROVE: plan checks, recommended allocation, intervention menu and plain-language actions (§2.4).

Rule-based and transparent on purpose: every number on the advisory can be traced to a rule or a table.
"""

from dataclasses import dataclass
from typing import Any

import pandas as pd

from app.core import policy
from app.domain import risk_basis
from app.domain.floor import floor_reading, floor_status
from app.domain.formatting import pct, peso
from app.domain.monitor import reported_zero_spending
from app.domain.priorities import rank_non_structural
from app.schemas.advise import (
    Action,
    AdviseRequest,
    AllocationLine,
    HazardReadingOut,
    InterventionOption,
    NonStructuralOption,
    RiskBasisOut,
    TimelinessOut,
)
from app.schemas.common import Check, CitationOut

RA10121 = CitationOut(**vars(policy.RA10121_SEC21))
JMC = CitationOut(**vars(policy.JMC_2013_1))
JMC_MITIGATION = CitationOut(**vars(policy.JMC_2013_1_MITIGATION))

MITIGATION_AREA = risk_basis.PREVENTION

FIT_LABELS = {
    "fits_ldrrmf": "Fits the LDRRMF",
    "needs_co_financing": "Needs co-financing (province, DPWH or NDRRM Fund)",
    "national_scale": "National scale: coordinate with the DPWH District Engineering Office or NDRRM Fund",
}

MIN_ACTIONS = 3
MAX_ACTIONS = 5
PEER_LOOKBACK_YEARS = 5
GROWTH_WINDOW_YEARS = 3


@dataclass(frozen=True)
class RevenueEstimate:
    amount: float
    is_projection: bool


def project_revenue(history: pd.DataFrame, fiscal_year: int) -> RevenueEstimate | None:
    """Latest actual ARI grown at the average yearly growth of the last 3 years (design doc A6)."""
    ari = history.set_index("fiscal_year")["ari"]
    ari = ari[ari > 0]  # an ARI of 0 means not reported: treat as missing (also drops NaN)
    if ari.empty:
        return None
    latest_year, latest = int(ari.index.max()), float(ari.iloc[-1])
    growth = ari.pct_change().tail(GROWTH_WINDOW_YEARS).mean()
    growth = 0.0 if pd.isna(growth) else max(min(float(growth), 0.25), -0.10)  # guard against outlier years
    years_ahead = max(fiscal_year - latest_year, 0)
    return RevenueEstimate(latest * (1 + growth) ** years_ahead, is_projection=True)


def plan_checks(estimate: float, total: float, qrf: float | None) -> list[Check]:
    floor = estimate * policy.LDRRMF_FLOOR_PCT / 100
    share = total / estimate * 100
    status = floor_status(share)
    reading, next_step = floor_reading(status, share, max(floor - total, 0.0))
    checks = [
        Check(
            id="P1", rule="At least 5% of estimated regular revenue", status=status,
            detail=f"Proposed {peso(total)} is {pct(share, 2)} of {peso(estimate)}: {reading}.",
            next_step=next_step, citation=RA10121,
        )
    ]
    if qrf is not None and total > 0:
        qrf_share = qrf / total * 100
        ok = abs(qrf_share - policy.QRF_SHARE_PCT) <= policy.QRF_TOLERANCE_PP
        checks.append(
            Check(
                id="P2", rule="30% Quick Response Fund", status="pass" if ok else "check",
                detail=f"Proposed QRF is {pct(qrf_share)} of the LDRRMF.",
                next_step=_qrf_step(total, floor, qrf_ok=ok), citation=JMC,
            )
        )
    return checks


def _qrf_step(total: float, floor: float, qrf_ok: bool) -> str | None:
    """QRF target on the recommended total (the proposal, raised to the floor), matching the allocation.

    A 30% QRF on a below-floor proposal passes, but still has to rise with the total.
    """
    recommended = max(total, floor)
    raised = recommended > total
    if qrf_ok and not raised:
        return None
    target = peso(recommended * policy.QRF_SHARE_PCT / 100)
    if not raised:
        return f"Set the QRF at {target} (30%)."
    if qrf_ok:
        return f"When you raise the LDRRMF to the recommended {peso(recommended)}, raise the QRF with it to {target} (30%)."
    return f"Set the QRF at {target}, 30% of the recommended {peso(recommended)} LDRRMF."


def allocation(total: float, shares_of_70: dict[str, float]) -> list[AllocationLine]:
    """QRF at 30%, then the 70% fund split by thematic area (shares from the risk basis rule table)."""
    qrf = total * policy.QRF_SHARE_PCT / 100
    fund70 = total - qrf
    lines = [AllocationLine(area="Quick Response Fund (30%)", share_pct=policy.QRF_SHARE_PCT, amount=qrf)]
    for area, share in shares_of_70.items():
        lines.append(AllocationLine(area=area, share_pct=round(share * 0.7, 1), amount=fund70 * share / 100))
    return lines


def _fit(cost_p25: float, mitigation_budget: float) -> str:
    if cost_p25 <= mitigation_budget:
        return "fits_ldrrmf"
    if cost_p25 <= mitigation_budget * policy.CO_FINANCING_MULTIPLE:
        return "needs_co_financing"
    return "national_scale"


def cost_price_basis(costs: pd.DataFrame) -> tuple[str, str | None]:
    """How intervention costs are priced (set by the pipeline), and the price index's source URL."""
    if costs.empty or "price_basis" not in costs:
        return "nominal pesos", None
    url = costs["price_source_url"].iloc[0] if "price_source_url" in costs else None
    return str(costs["price_basis"].iloc[0]), (str(url) if url else None)

def interventions(
    costs: pd.DataFrame,
    basis: risk_basis.RiskBasis,
    mitigation_budget: float,
    peer_projects: pd.DataFrame,
    timeliness: dict[str, TimelinessOut] | None = None,
) -> list[InterventionOption]:
    """Options for the plan's hazards: those that fit the budget first, then the LGU's worst hazard, then cost."""
    hazards = basis.hazards_used
    peer_counts = peer_projects["intervention_type"].value_counts()
    options = []
    for row in costs.itertuples(index=False):
        row_hazards = row.hazards.split(",")
        if not set(row_hazards) & set(hazards):
            continue
        fit = _fit(row.cost_p25, mitigation_budget)
        reading = risk_basis.reading_for(basis, row_hazards)
        options.append(
            InterventionOption(
                intervention_type=row.intervention_type, hazards=row_hazards, n_projects=int(row.n_projects),
                cost_p25=float(row.cost_p25), cost_median=float(row.cost_median), cost_p75=float(row.cost_p75),
                fit=fit, fit_label=FIT_LABELS[fit],
                peer_projects_last_5y=int(peer_counts.get(row.intervention_type, 0)),
                hazard_class=reading.hazard_class if reading else None,
                hazard_fact=reading.fact if reading else None,
                timeliness=(timeliness or {}).get(row.intervention_type),
            )
        )
    fit_order = {"fits_ldrrmf": 0, "needs_co_financing": 1, "national_scale": 2}
    return sorted(options, key=lambda o: (fit_order[o.fit], -(o.hazard_class or 0), o.cost_median))


def non_structural(basis: risk_basis.RiskBasis, lgu: dict[str, Any]) -> list[NonStructuralOption]:
    return [
        NonStructuralOption(
            item=p.item, thematic_area=p.thematic_area, citation=JMC, priority=p.reason is not None,
            reason=(p.reason[0].upper() + p.reason[1:] + ".") if p.reason else None,
        )
        for p in rank_non_structural(basis, lgu)
    ]


def peer_projects(all_projects: pd.DataFrame, peer_psgcs: set[str], fiscal_year: int) -> pd.DataFrame:
    recent = all_projects["completion_year"] >= fiscal_year - PEER_LOOKBACK_YEARS
    return all_projects[recent & all_projects["psgc"].isin(peer_psgcs)]


def actions(
    checks: list[Check],
    latest: dict[str, Any] | None,
    options: list[InterventionOption],
    trust_fund: float | None,
    basis: risk_basis.RiskBasis,
) -> list[Action]:
    """3-5 short sentences, each with its legal basis: the checks, flags and best-fitting intervention first,
    then standing good-practice steps until there are at least three."""
    result = [Action(text=f"{c.detail} {c.next_step}", citation=c.citation) for c in checks if c.next_step]
    if latest and reported_zero_spending(latest):
        result.append(
            Action(
                text=(
                    f"Confirm the {latest['fiscal_year']} spending of the 70% fund: BLGF shows ₱0 against "
                    f"{peso(latest['fund70_approp'])}, which can be a reporting gap."
                ),
                citation=RA10121,
            )
        )
    elif latest and latest.get("flag_idle_funds"):
        result.append(
            Action(
                text=(
                    f"Only {pct(latest['fund70_utilization_pct'], 0)} of the 70% fund was spent in "
                    f"{latest['fiscal_year']}. Prepare the procurement plan in Q1."
                ),
                citation=RA10121,
            )
        )
    if trust_fund:
        result.append(
            Action(
                text=(
                    f"Program the {peso(trust_fund)} trust-fund balance before it reverts "
                    f"({policy.TRUST_FUND_REVERSION_YEARS}-year limit)."
                ),
                citation=RA10121,
            )
        )
    fitting = [o for o in options if o.fit == "fits_ldrrmf"]
    if not fitting and options and basis.split.band == "high" and basis.driver:
        result.append(
            Action(
                text=(
                    f"{basis.driver.fact[0].upper()}{basis.driver.fact[1:]}, but no DPWH-scale work fits the mitigation "
                    "budget: request co-financing from the province, DPWH or the NDRRM Fund."
                ),
                citation=JMC_MITIGATION,
            )
        )
    if fitting:
        o = fitting[0]
        result.append(
            Action(
                text=f"{o.intervention_type} (median {peso(o.cost_median)}) fits the mitigation budget.",
                citation=JMC_MITIGATION,
            )
        )
    standing = _standing_actions(checks, has_trust_fund_action=bool(trust_fund))
    return (result + standing[: max(0, MIN_ACTIONS - len(result))])[:MAX_ACTIONS]


def _standing_actions(checks: list[Check], has_trust_fund_action: bool) -> list[Action]:
    """Good-practice steps that apply to every plan, skipping any the plan-specific actions already cover."""
    qrf_needs_change = any(c.id == "P2" and c.next_step for c in checks)
    steps = []
    if not qrf_needs_change:
        steps.append(Action(text="Keep the Quick Response Fund at 30% of the LDRRMF for relief and recovery.", citation=JMC))
    steps.append(
        Action(
            text=(
                "List the 70% fund's activities in the LDRRM plan and the Annual Investment Program "
                "so they can be procured early in the year."
            ),
            citation=JMC,
        )
    )
    if not has_trust_fund_action:
        steps.append(
            Action(
                text=(
                    "Move unspent LDRRMF to the special trust fund and program it within "
                    f"{policy.TRUST_FUND_REVERSION_YEARS} years, before it reverts."
                ),
                citation=RA10121,
            )
        )
    return steps


def _reading_out(reading: risk_basis.HazardReading) -> HazardReadingOut:
    return HazardReadingOut(**vars(reading), fact=reading.fact)


def risk_basis_out(basis: risk_basis.RiskBasis) -> RiskBasisOut:
    return RiskBasisOut(
        hazards=[_reading_out(r) for r in basis.readings],
        hazards_suggested=basis.hazards_suggested,
        hazards_used=basis.hazards_used,
        hazards_source=basis.hazards_source,
        driver=_reading_out(basis.driver) if basis.driver else None,
        vulnerability_class=basis.vulnerability.national,
        vulnerability_class_within_region=basis.vulnerability.within_region,
        vulnerability_scope=basis.vulnerability.scope,
        sensitivity_class=basis.sensitivity_class,
        adaptive_capacity_class=basis.adaptive_capacity_class,
        risk_class=basis.risk_class,
        split_rule=basis.split.rule,
        split_reason=basis.split.reason,
    )


def resolve_inputs(request: AdviseRequest, history: pd.DataFrame) -> tuple[RevenueEstimate | None, float | None]:
    estimate = (
        RevenueEstimate(request.est_regular_revenue, is_projection=False)
        if request.est_regular_revenue
        else project_revenue(history, request.fiscal_year)
    )
    if estimate is None:
        return None, None
    total = request.proposed_total
    if total is None:
        total = estimate.amount * policy.LDRRMF_FLOOR_PCT / 100
    return estimate, total
