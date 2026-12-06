"""MONITOR: compliance with RA 10121 and fund use over time (design doc §2.2, checks M1-M5)."""

from typing import Any

import pandas as pd

from app.core import policy
from app.domain.floor import floor_reading
from app.domain.formatting import pct, peso
from app.schemas.common import Check, CitationOut

RA10121 = CitationOut(**vars(policy.RA10121_SEC21))
JMC = CitationOut(**vars(policy.JMC_2013_1))


def _floor_check(year: dict[str, Any]) -> Check:
    share, status = year["ldrrmf_share_ari_pct"], year["check_floor"]
    detail = (
        f"{year['fiscal_year']} LDRRMF of {peso(year['ldrrmf_approp'])} is {pct(share, 2)} "
        f"of actual regular income ({peso(year['ari'])})"
    )
    next_step = None
    if status == "no_data":
        detail += "."
    else:
        reading, next_step = floor_reading(status, share, year["floor_gap_pesos"])
        detail += f": {reading}."
    return Check(
        id="M1", rule="At least 5% of regular revenue", status=status,
        detail=detail, next_step=next_step, citation=RA10121,
    )


def _qrf_check(year: dict[str, Any]) -> Check:
    share = year["qrf_share_pct"]
    status = year["check_qrf"]
    next_step = None if status != "check" else "Set the QRF at 30% of the LDRRMF and the rest for the 70% fund."
    return Check(
        id="M2", rule="30% Quick Response Fund", status=status,
        detail=f"QRF is {pct(share)} of the LDRRMF.", next_step=next_step, citation=JMC,
    )


def _utilization_check(year: dict[str, Any]) -> Check:
    used = year["fund70_utilization_pct"]
    idle = bool(year["flag_idle_funds"])
    unspent = year["unspent"]
    detail = f"{pct(used, 0)} of the 70% fund was spent in {year['fiscal_year']}; {peso(unspent)} was left unspent."
    return Check(
        id="M3", rule="Use of the 70% fund", status="flag" if idle else "pass",
        detail=detail,
        next_step=(
            "Prepare the mitigation and preparedness procurement plan in Q1 so funds are obligated within the year."
            if idle else None
        ),
        citation=RA10121,
    )


def _idle_funds_check(history: pd.DataFrame) -> Check:
    recent = history.tail(3)
    idle_years = int(recent["flag_idle_funds"].sum())
    total_unspent = float(recent["unspent"].sum())
    status = "flag" if idle_years >= 2 else "pass"
    first, last = int(recent["fiscal_year"].iloc[0]), int(recent["fiscal_year"].iloc[-1])
    span = str(last) if first == last else f"{first}–{last}"
    if idle_years:
        detail = (
            f"The 70% fund was under half spent in {idle_years} of {len(recent)} years ({span}); "
            f"{peso(total_unspent)} went unspent in that period."
        )
    else:
        detail = f"At least half of the 70% fund was spent in each year ({span})."
    return Check(
        id="M4", rule="Idle funds", status=status,
        detail=detail,
        next_step=(
            f"Review the special trust fund: unexpended LDRRMF reverts after {policy.TRUST_FUND_REVERSION_YEARS} years."
            if status == "flag" else None
        ),
        citation=RA10121,
    )


def _floor_budgeting_check(year: dict[str, Any]) -> Check:
    years = int(year["floor_budgeting_years"] or 0)
    flagged = bool(year["flag_floor_budgeting"])
    return Check(
        id="M5", rule="Budgeting at the floor", status="info" if flagged else "pass",
        detail=(
            f"The LDRRMF has stayed within 0.25 points of 5% for {years} straight years."
            if flagged else "The LDRRMF is not budgeted mechanically at the 5% floor."
        ),
        next_step="Size the fund to local risk, not only to the legal minimum." if flagged else None,
    )


def build_checks(history: pd.DataFrame) -> list[Check]:
    """Checks for the last year in `history`, plus the multi-year idle-funds check ending in that year."""
    if history.empty:
        return []
    latest = {k: (None if pd.isna(v) else v) for k, v in history.iloc[-1].items()}
    return [
        _floor_check(latest),
        _qrf_check(latest),
        _utilization_check(latest),
        _idle_funds_check(history),
        _floor_budgeting_check(latest),
    ]
