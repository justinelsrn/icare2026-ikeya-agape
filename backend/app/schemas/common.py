from typing import Literal

from pydantic import BaseModel, Field

CheckStatus = Literal["pass", "below", "at_floor", "above", "check", "flag", "info", "no_data"]


class CitationOut(BaseModel):
    code: str
    text: str


class Check(BaseModel):
    """One rule check, worded for an LGU budget officer: number, then rule, then next step."""

    id: str
    rule: str
    status: CheckStatus
    detail: str
    next_step: str | None = None
    citation: CitationOut | None = None


class Source(BaseModel):
    name: str
    url: str | None = None
    license: str | None = None


class PolicyResponse(BaseModel):
    ldrrmf_floor_pct: float = Field(description="LDRRMF floor, % of estimated regular revenue (RA 10121 Sec. 21)")
    at_floor_band_pp: float = Field(description="Points either side of the floor shown as 'at the floor'")
    qrf_share_pct: float = Field(description="Quick Response Fund, % of the LDRRMF")
    qrf_tolerance_pp: float
    idle_utilization_pct: float = Field(description="70%-fund use below this share is flagged as idle")
    high_gap_threshold: float
    trust_fund_reversion_years: int
    citations: list[CitationOut]
