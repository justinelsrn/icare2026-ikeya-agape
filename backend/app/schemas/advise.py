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
    hazards: list[Hazard] | None = Field(
        None, description="Hazards the plan covers; omit to use every hazard the NOAH maps show (class 2 or more)"
    )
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
    hazard_class: int | None = Field(description="This LGU's worst NOAH class among the hazards the option addresses")
    hazard_fact: str | None = Field(description="E.g. '22% of land is in medium or high landslide zones'")


class NonStructuralOption(BaseModel):
    item: str
    thematic_area: str
    citation: CitationOut
    priority: bool
    reason: str | None = Field(description="Why it is a priority here, from the risk basis or vulnerability indicators")


class HazardReadingOut(BaseModel):
    hazard: Hazard
    hazard_class: int = Field(description="1-5 from the share in medium or high zones: <10/10-20/20-35/35-50/>50%")
    medhigh_pct: float
    measure: Literal["people", "land"] = Field(description="people = residents in zones (Metro Manila flood), else land")
    layer: str
    fact: str


class RiskBasisOut(BaseModel):
    """What the 70% split and hazard selection are based on (rule table A7)."""

    hazards: list[HazardReadingOut] = Field(description="Every hazard with map data for this LGU")
    hazards_suggested: list[Hazard] = Field(description="Hazards the maps show at class 2 or more (flood if none)")
    hazards_used: list[Hazard]
    hazards_source: Literal["user", "data", "default"]
    driver: HazardReadingOut | None = Field(description="The hazard reading that sets the split's row")
    vulnerability_class: int | None
    vulnerability_scope: Literal["national", "metro_manila"]
    sensitivity_class: int | None
    adaptive_capacity_class: int | None = Field(description="1-5, higher = more capacity")
    risk_class: int | None
    split_rule: str
    split_reason: str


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
    allocation_template: str = Field(description="The rule table cell used, e.g. 'Rule table A7: exposure class 4-5 x vulnerability 4-5'")
    risk_basis: RiskBasisOut
    interventions: list[InterventionOption]
    cost_price_basis: str = Field(description="Price basis of intervention costs, e.g. '2025 prices (PSA ...)'")
    cost_price_source_url: str | None = Field(description="Source of the price index used to restate costs")
    non_structural: list[NonStructuralOption]
    actions: list[Action]
    notes: list[str]
