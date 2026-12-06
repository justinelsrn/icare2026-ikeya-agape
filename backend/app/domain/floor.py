"""The 5% floor check, shared by MONITOR (M1) and IMPROVE (P1) so both use one rule and one wording.

The pipeline applies the same bands to every LGU-year (`pipeline.finance._floor_check`).
"""

import math

from app.core import policy
from app.domain.formatting import peso

FLOOR_NOT_TARGET_STEP = (
    "RA 10121 sets 5% as a floor, not a target: size the fund to the needs in the LDRRM plan."
)


def floor_status(share: float | None) -> str:
    """below (< 4.75%), at_floor (4.75-5.25%), above (> 5.25%) or no_data."""
    if share is None or math.isnan(share):
        return "no_data"
    if abs(share - policy.LDRRMF_FLOOR_PCT) <= policy.AT_FLOOR_BAND_PP:
        return "at_floor"
    return "above" if share > policy.LDRRMF_FLOOR_PCT else "below"


def floor_reading(status: str, share: float, shortfall: float) -> tuple[str, str | None]:
    """Where the share sits relative to 5%, and the next step. `shortfall` is the pesos needed to reach 5%."""
    if status == "below":
        return f"below the floor, {peso(shortfall)} short of 5%", f"Add {peso(shortfall)} to reach the 5% floor."
    if status == "at_floor" and share < policy.LDRRMF_FLOOR_PCT:
        return f"at the floor, {peso(shortfall)} short of 5%", f"Add {peso(shortfall)} to reach 5%."
    if status == "at_floor":
        return "at the floor, meets 5%", FLOOR_NOT_TARGET_STEP
    return "above the floor", None
