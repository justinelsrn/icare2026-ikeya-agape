"""LGU search, Monitor and Evaluate panels."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core import policy
from app.domain import evaluate as ev
from app.domain import sources
from app.domain.monitor import build_checks
from app.schemas.lgu import (
    EvaluateResponse,
    FinanceYear,
    LguHeader,
    LguSummary,
    MonitorResponse,
    PeerComparison,
    ScoreClasses,
)
from app.services.repository import LguRepository, get_repository, row_to_dict

router = APIRouter(prefix="/lgus", tags=["lgus"])
Repo = Annotated[LguRepository, Depends(get_repository)]


def _summary(lgu: dict) -> LguSummary:
    return LguSummary(**{k: lgu.get(k) for k in LguSummary.model_fields})


def _int(value: float | None) -> int | None:
    return None if value is None else int(value)


def _header(lgu: dict) -> LguHeader:
    gap = lgu.get("gap_score")
    return LguHeader(
        **_summary(lgu).model_dump(),
        income_class_2020=lgu.get("income_class_2020"),
        population_2020=_int(lgu.get("population_2020")),
        is_ncr=bool(lgu.get("is_ncr")),
        classes=ScoreClasses(**{k: _int(lgu.get(f"{k}_class")) for k in ScoreClasses.model_fields}),
        vulnerability_class_within_region=_int(lgu.get("vulnerability_class_within_region")),
        gap_score=None if gap is None else round(gap, 1),
    )


@router.get("", response_model=list[LguSummary])
def search_lgus(
    repo: Repo,
    q: Annotated[str | None, Query(max_length=80, description="Name, province or PSGC prefix")] = None,
    province: str | None = None,
    limit: Annotated[int, Query(ge=1, le=2000)] = 20,
) -> list[LguSummary]:
    return [_summary(row_to_dict(r)) for _, r in repo.search(q, province, limit).iterrows()]


@router.get("/{psgc}", response_model=LguHeader)
def get_lgu(psgc: str, repo: Repo) -> LguHeader:
    """Panel header: identity, peer group and the 1-5 class badges."""
    return _header(repo.get(psgc))


@router.get("/{psgc}/monitor", response_model=MonitorResponse)
def monitor(
    psgc: str,
    repo: Repo,
    year: Annotated[int | None, Query(description="Fiscal year for the cards and checks; defaults to the latest")] = None,
) -> MonitorResponse:
    lgu = repo.get(psgc)
    history = repo.finance_history(psgc)
    latest_year = int(history["fiscal_year"].max()) if not history.empty else repo.latest_year
    year = year or latest_year
    # Checks describe the selected year; multi-year checks look back from it. No row that year -> no checks.
    up_to_year = history[history["fiscal_year"] <= year]
    has_year = bool((history["fiscal_year"] == year).any())
    comparisons = []
    for level, area in (
        ("peer_group", lgu.get("peer_group")),
        ("province", lgu["province"]),
        ("region", lgu["region"]),
        ("national", "Philippines"),
    ):
        if area is None:
            continue
        rows = repo.benchmarks(level, area)
        comparisons += [PeerComparison(**row_to_dict(r)) for _, r in rows.iterrows()]
    return MonitorResponse(
        lgu=_summary(lgu),
        latest_year=latest_year,
        year=year,
        history=[FinanceYear(**row_to_dict(r)) for _, r in history.iterrows()],
        checks=build_checks(up_to_year) if has_year else [],
        comparisons=comparisons,
        notes=[policy.INCOME_BASE_NOTE, policy.ADVISORY_NOTE],
        sources=[sources.BLGF],
    )


@router.get("/{psgc}/evaluate", response_model=EvaluateResponse)
def evaluate(psgc: str, repo: Repo) -> EvaluateResponse:
    lgu = repo.get(psgc)
    risk_assessed = lgu.get("risk_class") is not None
    notes = [] if risk_assessed else ["Hazard, exposure and risk are assessed for the Metro Manila pilot only."]
    return EvaluateResponse(
        lgu=_summary(lgu),
        risk_assessed=risk_assessed,
        risk_class=_int(lgu.get("risk_class")),
        hazard_class=_int(lgu.get("hazard_class")),
        exposure_class=_int(lgu.get("exposure_class")),
        vulnerability_class=_int(lgu.get("vulnerability_class")),
        vulnerability_class_within_region=_int(lgu.get("vulnerability_class_within_region")),
        sensitivity_class=_int(lgu.get("sensitivity_class")),
        adaptive_capacity_class=_int(lgu.get("adaptive_capacity_class")),
        hazard=ev.score_items(lgu, ev.HAZARD) if risk_assessed else [],
        exposure=ev.score_items(lgu, ev.EXPOSURE) if risk_assessed else [],
        sensitivity=ev.score_items(lgu, ev.SENSITIVITY),
        adaptive_capacity=ev.score_items(lgu, ev.ADAPTIVE_CAPACITY),
        comparison_set=lgu.get("comparison_set"),
        need_basis=lgu.get("need_basis"),
        need_score=lgu.get("need_score"),
        effort_score=lgu.get("effort_score"),
        gap_score=lgu.get("gap_score"),
        high_gap=bool(lgu.get("flag_high_gap")),
        projects_by_year=ev.projects_by_year(repo.projects(psgc)),
        notes=notes,
        sources=[sources.CENSUS, sources.POVERTY, sources.BLGF, sources.DPWH]
        + ([sources.NOAH, sources.META] if risk_assessed else []),
    )
