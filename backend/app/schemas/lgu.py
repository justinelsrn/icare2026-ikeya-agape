from pydantic import BaseModel, Field

from app.schemas.common import Check, Source


class LguSummary(BaseModel):
    psgc: str
    name: str
    province: str
    region: str
    lgu_type: str | None
    peer_group: str | None


# 1-5 class, 5 = most concern; None = not assessed (hazard, exposure and risk cover the NCR pilot only).
ScoreClass = int | None


class ScoreClasses(BaseModel):
    risk: ScoreClass
    hazard: ScoreClass
    exposure: ScoreClass
    vulnerability: ScoreClass


class LguHeader(LguSummary):
    """Panel header: identity plus the badges shown on every tab."""

    income_class_2020: str | None
    population_2020: int | None
    is_ncr: bool
    classes: ScoreClasses
    vulnerability_class_within_region: ScoreClass = Field(description="Class among Metro Manila LGUs; None elsewhere")
    gap_score: float | None = Field(description="Need minus effort, -100 to 100. Exploratory indicator.")


class FinanceYear(BaseModel):
    fiscal_year: int
    ari: float | None
    ldrrmf_approp: float | None
    ldrrmf_spent: float | None
    fund70_approp: float | None
    fund70_spent: float | None
    qrf_approp: float | None
    qrf_spent: float | None
    ldrrmf_share_ari_pct: float | None
    qrf_share_pct: float | None
    fund70_utilization_pct: float | None
    qrf_utilization_pct: float | None
    unspent: float | None
    check_floor: str
    check_qrf: str
    flag_idle_funds: bool
    flag_floor_budgeting: bool


class PeerComparison(BaseModel):
    level: str
    area: str
    fiscal_year: int
    n_lgus: int
    median_share_ari_pct: float | None
    median_fund70_utilization_pct: float | None
    median_qrf_utilization_pct: float | None
    median_ldrrmf_approp: float | None
    share_meeting_floor_pct: float | None
    share_at_floor_pct: float | None
    share_idle_funds_pct: float | None


class MonitorResponse(BaseModel):
    lgu: LguSummary
    latest_year: int
    year: int = Field(description="Year the checks describe; checks are empty when the LGU has no data that year")
    history: list[FinanceYear]
    checks: list[Check]
    comparisons: list[PeerComparison]
    notes: list[str]
    sources: list[Source]


class ScoreItem(BaseModel):
    key: str
    label: str
    value: float | None
    unit: str | None = None
    score_1_to_5: int | None = None


class ProjectYear(BaseModel):
    completion_year: int
    n_projects: int
    total_cost: float


class EvaluateResponse(BaseModel):
    lgu: LguSummary
    risk_assessed: bool
    risk_class: int | None
    hazard_class: int | None
    exposure_class: int | None
    vulnerability_class: int | None
    vulnerability_class_within_region: int | None = Field(description="Class among Metro Manila LGUs; None elsewhere")
    sensitivity_class: int | None
    adaptive_capacity_class: int | None
    hazard: list[ScoreItem]
    exposure: list[ScoreItem]
    sensitivity: list[ScoreItem]
    adaptive_capacity: list[ScoreItem]
    comparison_set: str | None
    need_basis: str | None
    need_score: float | None
    effort_score: float | None
    gap_score: float | None
    high_gap: bool
    projects_by_year: list[ProjectYear]
    notes: list[str]
    sources: list[Source]
