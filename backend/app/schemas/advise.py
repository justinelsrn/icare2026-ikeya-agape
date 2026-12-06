from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import Check, CitationOut

Hazard = Literal["flood", "landslide", "storm_surge"]
FitLabel = Literal["fits_ldrrmf", "needs_co_financing", "national_scale"]


class AdviseRequest(BaseModel):
    psgc: str
    fiscal_year: int = 2027
    est_regular_revenue: float | None = Field(None, gt=0, description="Defaults to a projection of actual ARI")
    proposed_total: float | None = Field(None, ge=0, description="Proposed LDRRMF; defaults to the 5% floor")
    proposed_qrf: float | None = Field(None, ge=0)
    hazards: list[Hazard] = Field(default_factory=lambda: ["flood"])
    trust_fund_balance: float | None = Field(None, ge=0, description="Unexpended LDRRMF carried in the trust fund")


class AllocationLine(BaseModel):
    area: str
    share_pct: float
    amount: float


class InterventionOption(BaseModel):
    intervention_type: str
    hazards: list[str]
    n_projects: int
    cost_p25: float
    cost_median: float
    cost_p75: float
    fit: FitLabel
    fit_label: str
    peer_projects_last_5y: int


class NonStructuralOption(BaseModel):
    item: str
    thematic_area: str
    citation: CitationOut


class Action(BaseModel):
    text: str
    citation: CitationOut


class AdviseResponse(BaseModel):
    psgc: str
    name: str
    fiscal_year: int
    est_regular_revenue: float
    revenue_is_projection: bool
    floor_amount: float
    proposed_total: float
    checks: list[Check]
    recommended_total: float
    allocation: list[AllocationLine]
    allocation_template: str
    interventions: list[InterventionOption]
    cost_price_basis: str = Field(description="Price basis of intervention costs, e.g. '2025 prices (PSA ...)'")
    cost_price_source_url: str | None = Field(description="Source of the price index used to restate costs")
    non_structural: list[NonStructuralOption]
    actions: list[Action]
    notes: list[str]
