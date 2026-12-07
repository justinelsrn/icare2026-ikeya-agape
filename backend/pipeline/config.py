"""Paths and policy constants shared by every pipeline step."""

from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent

# Inputs
RAW_DATA_DIR = REPO_ROOT / "data"            # organizers' starter data (committed)
HAZARD_DIR = REPO_ROOT / "hazard"            # large outside layers (gitignored)
REFERENCE_DIR = BACKEND_ROOT / "data" / "reference"  # vulnerability table built earlier (legacy/)

LDRRMF_PATH = RAW_DATA_DIR / "LGF" / "LDRRMF" / "lgu_ldrrmf_2018_2025.parquet"
ARI_PATH = RAW_DATA_DIR / "LGF" / "ARI" / "lgu_ari_2009_2025.parquet"
FLOOD_CONTROL_PATH = RAW_DATA_DIR / "BetterGov" / "Flood_Control" / "bettergov_flood_control_projects.parquet"
DPWH_PATH = RAW_DATA_DIR / "BetterGov" / "DPWH_Projects" / "dpwh_contracts_2016_2026.parquet"
ADM3_SHAPEFILE = HAZARD_DIR / "Boundaries" / "phl_admin3.shp"
VULNERABILITY_PATH = REFERENCE_DIR / "vulnerability_by_lgu.parquet"

# Outputs (committed, loaded by the API at startup)
OUTPUT_DIR = BACKEND_ROOT / "data" / "processed"
# Hazard and exposure tables: built from hazard/ by `python -m pipeline.build_hazard`, committed,
# and read by `pipeline.run`, so a fresh clone needs no raw hazard shapefiles.
HAZARD_LGU_PATH = OUTPUT_DIR / "hazard_by_lgu.csv"  # every city/municipality
HAZARD_NCR_PATH = OUTPUT_DIR / "hazard_by_lgu_ncr.csv"
EXPOSURE_NCR_PATH = OUTPUT_DIR / "exposure_ncr.csv"

# Analysis window
FIRST_YEAR = 2018
LATEST_YEAR = 2025
EFFORT_WINDOW_YEARS = 3  # effort = average of the last 3 fiscal years

# Intervention costs are restated to PRICE_TARGET_YEAR prices with the annual index in reference/price_index.csv.
# Same-year ratios (5% floor, 70/30, utilization) and the revenue projection stay in nominal pesos by design.
PRICE_INDEX_PATH = Path(__file__).resolve().parent / "reference" / "price_index.csv"
PRICE_TARGET_YEAR = LATEST_YEAR

# RA 10121 Sec. 21 rules and DSS thresholds (see design doc §2.2)
LDRRMF_FLOOR_PCT = 5.0          # LDRRMF >= 5% of estimated regular revenue
AT_FLOOR_BAND_PP = 0.25         # 4.75-5.25% shows as "at the floor"
SHARE_BAND_LOW_PCT = 4.0        # disaster-fund share map: < 4% most concern ...
SHARE_BAND_HIGH_PCT = 6.0       # ... > 6% least concern; the at-floor band sits in the middle
QRF_SHARE_PCT = 30.0            # QRF = 30% of LDRRMF
QRF_TOLERANCE_PP = 0.5          # rounding tolerance for the 30% check
IDLE_UTILIZATION_PCT = 50.0     # 70% fund spent below this share = idle-funds flag
FLOOR_BUDGETING_BAND_PP = AT_FLOOR_BAND_PP  # at the floor ...
FLOOR_BUDGETING_MIN_YEARS = 3   # ... for 3+ consecutive years
HIGH_GAP_THRESHOLD = 25         # gap > 25 = "high risk relative to spending effort among peers"
ARI_QUINTILES = 5
