"""Legal rules, thresholds and citations used by every check. One place to update if guidance changes.

Outputs are advisory with legal citations, not legal rulings (COA, DBM, DILG and the courts rule).
"""

from dataclasses import dataclass

# Legal thresholds come from the pipeline config so the API and the tables it serves never disagree.
from pipeline.config import (  # noqa: F401  (re-exported)
    FLOOR_BUDGETING_MIN_YEARS,
    HIGH_GAP_THRESHOLD,
    IDLE_UTILIZATION_PCT,
    LATEST_YEAR,
    LDRRMF_FLOOR_PCT,
    NEAR_FLOOR_PCT,
    QRF_SHARE_PCT,
    QRF_TOLERANCE_PP,
)

# API-only constants
TRUST_FUND_REVERSION_YEARS = 5
CO_FINANCING_MULTIPLE = 5  # an intervention "needs co-financing" if its P25 cost <= 5x the mitigation budget


@dataclass(frozen=True)
class Citation:
    code: str
    text: str


RA10121_SEC21 = Citation(
    "RA 10121, Sec. 21",
    "Not less than 5% of estimated revenue from regular sources is set aside as the LDRRMF; "
    "30% of it is a Quick Response Fund; unexpended LDRRMF goes to a special trust fund and "
    "reverts to the general fund if unused after 5 years.",
)
JMC_2013_1 = Citation(
    "NDRRMC-DBM-DILG JMC No. 2013-1",
    "Allocation and use of the LDRRMF: 70% for prevention and mitigation, preparedness, response, "
    "rehabilitation and recovery; 30% QRF for relief and recovery.",
)
LBM_ANNUAL = Citation(
    "DBM Local Budget Memorandum (annual)",
    "Restates the 5% LDRRMF requirement in LGU budget preparation.",
)

ADVISORY_NOTE = (
    "Advisory only, with legal citations. It is not a legal ruling; COA, DBM, DILG and the courts rule on compliance."
)
INCOME_BASE_NOTE = (
    "Compared with same-year actual Annual Regular Income (BLGF), because no open dataset publishes each LGU's "
    "estimated revenue. Treat as an indicator; enter your own estimate in the plan form."
)
EXPLORATORY_NOTE = (
    "Exploratory indicator for planning. It ranks LGUs within a comparison group and does not judge any LGU."
)
