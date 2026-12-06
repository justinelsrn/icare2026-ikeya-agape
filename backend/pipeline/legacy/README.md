# One-off scripts that built `data/reference/`

These scripts produced the vulnerability, NCR hazard and NCR exposure tables in `backend/data/reference/`.
They were run once in an exploratory environment and still use that environment's absolute input paths
(`/mnt/user-data/uploads/hazard/...` = this repo's `hazard/` folder). Edit the path constants at the top
before re-running. Method and sources: `backend/data/reference/VULNERABILITY_METHOD.md`.

| Script | Output |
|---|---|
| `build.py` | census and BLGF indicators per LGU (`indicators_raw.parquet`) |
| `poverty.py` | PSA 2021 municipal (SAE) and city poverty incidence |
| `score.py` | `vulnerability_by_lgu.parquet` (quintile scores, V, H, E, R) |
| `haz2.py` | `hazard_by_lgu_ncr.csv` (NOAH flood, landslide, storm-surge shares) |
| `expo.py` | `exposure_ncr.csv` (Meta 2020 population in each flood class) |
