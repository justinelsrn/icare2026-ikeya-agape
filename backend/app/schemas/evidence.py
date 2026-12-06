from typing import Literal

from pydantic import BaseModel

from app.schemas.common import Source

Verdict = Literal["reduction", "no-change", "insufficient"]


class EventStudyPoint(BaseModel):
    event_time: int  # years since first completion; -1 is the reference year
    effect_pct: float
    ci_low_pct: float
    ci_high_pct: float


class EvidenceItem(BaseModel):
    """Average effect of a project type on affected families. Never about a specific project, LGU or contractor."""

    intervention_type: str
    verdict: Verdict
    verdict_reason: str | None
    effect_pct: float | None
    ci_low_pct: float | None
    ci_high_pct: float | None
    n_treated_towns: int
    n_control_towns: int
    pretrend_p: float | None
    event_study: list[EventStudyPoint]
    outcome: str
    window: str
    method: str
    limits: list[str]
    sources: list[Source]


class ImpactYear(BaseModel):
    year: int
    affected_families: int
    houses_damaged: int
    projects_completed: int  # completed DPWH Flood Control & Drainage contracts located in the town that year


class LguImpactsResponse(BaseModel):
    psgc: str
    years: list[ImpactYear]
    note: str
    sources: list[Source]
