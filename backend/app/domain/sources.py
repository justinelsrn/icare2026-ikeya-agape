"""Source lines shown under every chart and panel (hackathon rule: cite external data on every chart)."""

from app.schemas.common import Source

BLGF = Source(name="BLGF LDRRMF and Annual Regular Income, 2018-2025 (ICARE 2026 starter data)")
DPWH = Source(name="BetterGov flood control projects and DPWH contracts (ICARE 2026 starter data)")
SAKUNA = Source(
    name="DSWD DROMIC situation reports, cleaned by sakuna", url="https://github.com/OrcaDS/sakuna", license="CC BY 4.0"
)
NOAH = Source(name="UPRI Project NOAH hazard maps, Metro Manila", url="https://noah.up.edu.ph", license="ODbL 1.0")
META = Source(
    name="Meta High Resolution Population Density Maps 2020",
    url="https://data.humdata.org/dataset/philippines-high-resolution-population-density-maps-demographic-estimates",
    license="CC BY 4.0",
)
CENSUS = Source(
    name="PSA 2020 Census tables via OCHA / HDX",
    url="https://data.humdata.org/organization/ocha-philippines",
    license="CC BY",
)
POVERTY = Source(
    name="PSA 2021 City/Municipal Small Area Poverty Estimates and official city estimates",
    url="https://psa.gov.ph/statistics/poverty",
)
