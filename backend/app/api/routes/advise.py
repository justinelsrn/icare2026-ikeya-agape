"""POST /advise: turns a draft LDRRMF plan into checks, an allocation, an intervention menu and actions."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from app.core import policy
from app.domain import advise as adv
from app.domain import timeliness
from app.domain.beneficiaries import potential_beneficiaries
from app.domain.risk_basis import build_risk_basis
from app.schemas.advise import AdviseRequest, AdviseResponse
from app.services.repository import LguRepository, get_repository, row_to_dict

router = APIRouter(tags=["advise"])


@router.post("/advise", response_model=AdviseResponse)
def advise(request: AdviseRequest, repo: Annotated[LguRepository, Depends(get_repository)]) -> AdviseResponse:
    lgu = repo.get(request.psgc)
    history = repo.finance_history(request.psgc)
    estimate, total = adv.resolve_inputs(request, history)
    if estimate is None or total is None:
        raise HTTPException(422, "No income history for this LGU; enter est_regular_revenue.")

    checks = adv.plan_checks(estimate.amount, total, request.proposed_qrf)
    floor = estimate.amount * policy.LDRRMF_FLOOR_PCT / 100
    recommended = max(total, floor)
    basis = build_risk_basis(lgu, repo.national_hazard(lgu.get("boundary_pcode")), request.hazards)
    lines = adv.allocation(recommended, basis.split.shares)
    mitigation_budget = next(line.amount for line in lines if line.area == adv.MITIGATION_AREA)

    peers = set(repo.lgus.loc[repo.lgus["comparison_set"] == lgu.get("comparison_set"), "psgc"])
    peer_projects = adv.peer_projects(repo.all_projects(), peers, request.fiscal_year)
    costs = repo.intervention_costs()
    durations = timeliness.lookup(repo.intervention_timeliness(), lgu.get("region"))
    options = adv.interventions(costs, basis, mitigation_budget, peer_projects, durations)
    price_basis, price_url = adv.cost_price_basis(costs)
    latest = row_to_dict(history.iloc[-1]) if not history.empty else None

    notes = [policy.ADVISORY_NOTE, f"Intervention costs are DPWH national contracts in {price_basis}, not LGU-funded items."]
    if basis.hazards_source == "default":
        notes.append("No NOAH hazard map shows medium or high hazard for this LGU, so flood is assumed. Tick the hazards that apply.")
    if estimate.is_projection:
        notes.insert(0, "Estimated revenue is projected from Annual Regular Income (RA 11964 IRR); replace it with the Local Finance Committee's estimate.")
    return AdviseResponse(
        psgc=request.psgc,
        name=lgu["name"],
        fiscal_year=request.fiscal_year,
        est_regular_revenue=estimate.amount,
        revenue_is_projection=estimate.is_projection,
        floor_amount=floor,
        proposed_total=total,
        checks=checks,
        recommended_total=recommended,
        allocation=lines,
        allocation_template=basis.split.rule,
        risk_basis=adv.risk_basis_out(basis),
        interventions=options,
        cost_price_basis=price_basis,
        cost_price_source_url=price_url,
        non_structural=adv.non_structural(basis, lgu),
        beneficiaries=potential_beneficiaries(lgu, basis),
        actions=adv.actions(checks, latest, options, request.trust_fund_balance, basis),
        notes=notes,
    )
