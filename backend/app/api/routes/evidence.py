"""Impact evidence per intervention type (stacked DiD, pipeline/evidence.py) and each LGU's own impact history."""

from typing import Annotated

import numpy as np
from fastapi import APIRouter, Depends

from app.domain import sources
from app.schemas.evidence import EvidenceItem, LguImpactsResponse
from app.services.repository import LguRepository, get_repository

router = APIRouter(tags=["evidence"])
Repo = Annotated[LguRepository, Depends(get_repository)]

DESCRIPTIVE_NOTE = (
    "Descriptive only: this town's own yearly totals, which rise and fall with storm tracks. "
    "It does not show whether any project worked."
)


def _plain(value):
    """Parquet list cells come back as numpy arrays of dicts; pydantic wants lists."""
    return value.tolist() if isinstance(value, np.ndarray) else value


@router.get("/evidence", response_model=list[EvidenceItem])
def list_evidence(repo: Repo) -> list[EvidenceItem]:
    """One item per intervention type, plus all flood-control works pooled."""
    df = repo.impact_estimates()
    return [EvidenceItem(**{k: _plain(v) for k, v in row.items()}) for row in df.to_dict("records")]


@router.get("/lgus/{psgc}/impacts", response_model=LguImpactsResponse)
def lgu_impacts(psgc: str, repo: Repo) -> LguImpactsResponse:
    repo.get(psgc)  # 404 for unknown codes
    columns = ["year", "affected_families", "houses_damaged", "projects_completed"]
    years = repo.lgu_impacts(psgc)[columns].astype(int).to_dict("records")
    return LguImpactsResponse(psgc=psgc, years=years, note=DESCRIPTIVE_NOTE, sources=[sources.SAKUNA, sources.DPWH])
