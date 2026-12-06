"""Reference data: intervention costs, comparison benchmarks, policy constants and methodology."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends

from app.core import policy
from app.domain import sources
from app.schemas.common import CitationOut, PolicyResponse
from app.schemas.lgu import PeerComparison
from app.services.repository import LguRepository, get_repository, row_to_dict

router = APIRouter(tags=["reference"])
Repo = Annotated[LguRepository, Depends(get_repository)]


@router.get("/interventions")
def intervention_costs(repo: Repo) -> list[dict]:
    """Cost quartiles by intervention type (DPWH flood-control contracts). Filtered and labeled in /advise."""
    return [row_to_dict(r) for _, r in repo.intervention_costs().iterrows()]


@router.get("/benchmarks", response_model=list[PeerComparison])
def benchmarks(
    repo: Repo,
    level: Literal["national", "region", "province", "peer_group"] = "national",
    area: str | None = None,
) -> list[PeerComparison]:
    return [PeerComparison(**row_to_dict(r)) for _, r in repo.benchmarks(level, area).iterrows()]


@router.get("/policy", response_model=PolicyResponse)
def policy_constants() -> PolicyResponse:
    """Legal shares and DSS thresholds, so clients never hard-code them."""
    return PolicyResponse(
        ldrrmf_floor_pct=policy.LDRRMF_FLOOR_PCT,
        at_floor_band_pp=policy.AT_FLOOR_BAND_PP,
        qrf_share_pct=policy.QRF_SHARE_PCT,
        qrf_tolerance_pp=policy.QRF_TOLERANCE_PP,
        idle_utilization_pct=policy.IDLE_UTILIZATION_PCT,
        high_gap_threshold=policy.HIGH_GAP_THRESHOLD,
        trust_fund_reversion_years=policy.TRUST_FUND_REVERSION_YEARS,
        citations=[CitationOut(**vars(c)) for c in policy.CITATIONS],
    )


@router.get("/methodology")
def methodology() -> dict:
    return {
        "rules": [vars(c) for c in policy.CITATIONS],
        "thresholds": {
            "ldrrmf_floor_pct": policy.LDRRMF_FLOOR_PCT,
            "at_floor_band_pp": policy.AT_FLOOR_BAND_PP,
            "qrf_share_pct": policy.QRF_SHARE_PCT,
            "idle_utilization_pct": policy.IDLE_UTILIZATION_PCT,
            "high_gap_threshold": policy.HIGH_GAP_THRESHOLD,
        },
        "formulas": {
            "vulnerability": "V = (Sensitivity + (6 - Adaptive capacity)) / 2, each a mean of national quintile scores",
            "risk": "R = round(cube root of H x E x V), Metro Manila pilot only",
            "effort": "mean percentile rank of LDRRMF share of income and 70%-fund use, 3-year averages",
            "gap": "need percentile rank - effort percentile rank, within the comparison group",
        },
        "limitations": [policy.INCOME_BASE_NOTE, policy.EXPLORATORY_NOTE, policy.ADVISORY_NOTE],
        "sources": [s.model_dump() for s in (sources.BLGF, sources.DPWH, sources.NOAH, sources.META, sources.CENSUS, sources.POVERTY)],
    }
