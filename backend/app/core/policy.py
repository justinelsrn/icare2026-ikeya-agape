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
    AT_FLOOR_BAND_PP,
    LDRRMF_FLOOR_PCT,
    SHARE_BAND_HIGH_PCT,
    SHARE_BAND_LOW_PCT,
    QRF_SHARE_PCT,
    QRF_TOLERANCE_PP,
)

# API-only constants
TRUST_FUND_REVERSION_YEARS = 5
CO_FINANCING_MULTIPLE = 5  # an intervention "needs co-financing" if its P25 cost <= 5x the mitigation budget
# M4 "idle funds" is off for now: its 2-of-3-years / 50% rule is our own, not a legal test (RA 10121 Sec. 21 only
# moves unexpended LDRRMF to a trust fund). Set to True to bring the check back in the API and the Monitor tab.
IDLE_FUNDS_CHECK_ENABLED = False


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
JMC_2013_1_MITIGATION = Citation(
    "NDRRMC-DBM-DILG JMC No. 2013-1, eligible uses",
    "Prevention and mitigation, including structural works that reduce hazard exposure, is an eligible use "
    "of the 70% LDRRMF.",
)
RA11964_IRR_ARI = Citation(
    "RA 11964 IRR, definition of Annual Regular Income",
    "Revenues, including fees and receipts, actually realized and reported yearly on a cash basis from regular "
    "sources, including the National Tax Allotment and shares in national wealth, excise, VAT and ecozone taxes, "
    "excluding non-recurring receipts such as aids, grants, loan proceeds and sales of assets; computed from the "
    "Statement of Receipts and Expenditures submitted to BLGF.",
)
LBM_ANNUAL = Citation(
    "DBM Local Budget Memorandum (annual)",
    "Restates the 5% LDRRMF requirement in LGU budget preparation.",
)

CITATIONS = (RA10121_SEC21, JMC_2013_1, JMC_2013_1_MITIGATION, LBM_ANNUAL, RA11964_IRR_ARI)

ZERO_SPENDING_NOTE = (
    "₱0 reported to BLGF. An exact zero can be a reporting gap; check the LGU's own statements before drawing "
    "conclusions."
)

ADVISORY_NOTE = (
    "Advisory only, with legal citations. It is not a legal ruling; COA, DBM, DILG and the courts rule on compliance."
)
INCOME_BASE_NOTE = (
    "The 5% check uses Annual Regular Income as defined in the RA 11964 IRR: regular-source revenue actually "
    "realized, including the NTA, from the SRE submitted to BLGF. RA 10121 applies 5% to the estimate made at budget "
    "time, so shares within 0.25 points of 5% (4.75% to 5.25%) show as at the floor. In the Improve tab, enter the Local Finance "
    "Committee's estimate."
)
EXPLORATORY_NOTE = (
    "Exploratory indicator for planning. It ranks LGUs within a comparison group and does not judge any LGU."
)
