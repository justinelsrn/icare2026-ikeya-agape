"""Build every processed table the API serves.  Usage (from backend/):  python -m pipeline.run"""

import pandas as pd

from . import config as cfg
from .benchmarks import build_benchmarks
from .boundaries import export_topojson, load_boundaries, resolve_boundary_codes
from .crosswalk import PsgcIndex, build_crosswalk
from .evidence import build_impact_estimates, build_lgu_impacts, load_outcomes, load_treatments
from .finance import build_profile, city_or_municipality_rows, load_ari, load_ldrrmf
from .interventions import build_cost_table, load_projects, locate_projects
from .timeliness import build_timeliness
from .scores import assign_peer_groups, attach_ncr_hazard, compute_gap, load_master


def _write(df: pd.DataFrame, name: str) -> None:
    df.to_parquet(cfg.OUTPUT_DIR / f"{name}.parquet", index=False)
    print(f"  {name}: {len(df):,} rows")


def main() -> None:
    cfg.OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    print("Loading inputs")
    boundaries = load_boundaries()
    master = attach_ncr_hazard(resolve_boundary_codes(load_master(), boundaries))
    print(f"  {master['boundary_pcode'].notna().sum():,} of {len(master):,} LGUs have a map shape")
    ldrrmf, ari = load_ldrrmf(), load_ari()

    print("Crosswalk")
    blgf_rows = pd.concat([city_or_municipality_rows(ldrrmf), city_or_municipality_rows(ari)])
    crosswalk = build_crosswalk(blgf_rows, PsgcIndex.from_master(master))
    crosswalk.to_csv(cfg.OUTPUT_DIR / "lgu_crosswalk.csv", index=False)  # for human review
    crosswalk.to_parquet(cfg.OUTPUT_DIR / "lgu_crosswalk.parquet", index=False)  # keeps PSGC leading zeros
    print(f"  {crosswalk['psgc'].notna().mean():.1%} of {len(crosswalk):,} BLGF spellings matched")

    print("Finance profile and scores")
    profile = build_profile(ldrrmf, ari, crosswalk)
    lgus = compute_gap(assign_peer_groups(master, profile), profile)
    _write(profile, "lgu_finance")
    _write(lgus, "lgus")
    _write(build_benchmarks(profile, lgus), "finance_benchmarks")

    print("Interventions")
    projects = load_projects()
    _write(build_cost_table(projects), "intervention_costs")
    located = locate_projects(projects, boundaries, lgus)
    _write(located, "lgu_projects")
    _write(build_timeliness(projects, located, lgus), "intervention_timeliness")

    print("Impact evidence (sakuna DROMIC x DPWH completions)")
    outcomes, completions = load_outcomes(lgus), load_treatments(boundaries, lgus)
    _write(build_impact_estimates(outcomes, completions), "impact_estimates")
    _write(build_lgu_impacts(outcomes, completions), "lgu_impacts")

    print("Boundaries")
    size = export_topojson(boundaries, lgus, cfg.OUTPUT_DIR / "boundaries.topojson")
    print(f"  boundaries.topojson: {size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
