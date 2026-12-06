from typing import Literal

from pydantic import BaseModel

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
