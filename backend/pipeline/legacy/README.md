# One-off scripts that built `data/reference/`

These scripts produced the vulnerability table in `backend/data/reference/`.
They were run once in an exploratory environment and still use that environment's absolute input paths
(`/mnt/user-data/uploads/hazard/...` = this repo's `hazard/` folder). Edit the path constants at the top
before re-running. Method and sources: `backend/data/reference/VULNERABILITY_METHOD.md`.

| Script | Output |
|---|---|
| `build.py` | census and BLGF indicators per LGU (`indicators_raw.parquet`) |
| `poverty.py` | PSA 2021 municipal (SAE) and city poverty incidence |
| `score.py` | `vulnerability_by_lgu.parquet` (quintile scores, V, H, E, R) |

The NCR hazard and exposure tables (formerly `haz2.py` and `expo.py`) are now rebuilt reproducibly by
`python -m pipeline.build_hazard`; see `backend/pipeline/README.md`.
