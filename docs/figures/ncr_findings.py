"""Every number quoted in README §6 (Metro Manila pilot), re-derived from the processed tables.

Usage (repo root):  python docs/figures/ncr_findings.py backend/data/processed
Charts: make_figures.py. Aggregates only: no LGU is named.
"""

import sys

import pandas as pd

D = sys.argv[1] if len(sys.argv) > 1 else "backend/data/processed"
F = pd.read_parquet(f"{D}/lgu_finance.parquet")
L = pd.read_parquet(f"{D}/lgus.parquet").set_index("psgc")
P = pd.read_parquet(f"{D}/lgu_projects.parquet")
n = L[L.is_ncr].copy()
f = F[F.psgc.isin(n.index)]
B = 1e9


def rho(a: pd.Series, b: pd.Series) -> str:
    both = pd.concat([a, b], axis=1).dropna()
    return f"Spearman rho = {both.corr('spearman').iloc[0, 1]:.2f} (n = {len(both)})"


n["exposed"] = n.ex_f100_pop_c2 + n.ex_f100_pop_c3
w = f[f.fiscal_year.between(2023, 2025)].groupby("psgc").agg(
    share=("ldrrmf_share_ari_pct", "mean"), util=("fund70_utilization_pct", "mean"),
    approp=("ldrrmf_approp", "mean"), fund70=("fund70_approp", "mean"))
n = n.join(w)
n["dpwh"] = P[P.psgc.isin(n.index) & P.infra_year.between(2018, 2025)].groupby("psgc").cost.sum()
n["dpwh"] = n["dpwh"].fillna(0)
hi = n.exposed_medhigh_pct >= 35

print("== Hazard and exposure (NOAH 100-year flood x Meta 2020)")
print(f"residents in medium/high zones: {n.exposed.sum() / 1e6:.2f}M of {n.ex_pop.sum() / 1e6:.2f}M "
      f"({n.exposed.sum() / n.ex_pop.sum():.1%}); in high zones {n.ex_f100_pop_c3.sum() / 1e6:.2f}M")
land = (n.hz_flood100_c2_sqkm + n.hz_flood100_c3_sqkm).sum() / n.hz_area_sqkm.sum()
print(f"land in medium/high zones: {land:.1%}; LGUs where people share > land share: "
      f"{(n.exposed_medhigh_pct > n.hazard_medhigh_pct).sum()} of {len(n)}; {rho(n.exposed_medhigh_pct, n.hazard_medhigh_pct)}")
for rp in (5, 25):
    print(f"medium/high at {rp}-year: {(n[f'ex_f{rp}_pop_c2'] + n[f'ex_f{rp}_pop_c3']).sum() / 1e6:.2f}M")
print(f"any flood level (100-yr): 60+ {n.ex_f100_eld_exposed.sum() / 1e3:.0f}k of {n.ex_eld.sum() / 1e3:.0f}k; "
      f"under 5 {n.ex_f100_kid_exposed.sum() / 1e3:.0f}k of {n.ex_kid.sum() / 1e3:.0f}k")
surge = (n.hz_ssa4_c2_sqkm + n.hz_ssa4_c3_sqkm)
print(f"storm surge SSA 4 medium/high: {surge.sum() / n.hz_area_sqkm.sum():.1%} of land, in {(surge > 0).sum()} LGUs; "
      f"landslide medium/high: {(n.hz_landslide_c2_sqkm + n.hz_landslide_c3_sqkm).sum():.2f} km2")

print("\n== Classes and risk")
for c in ["hazard_class", "exposure_class", "vulnerability_class", "vulnerability_class_within_region", "risk_class"]:
    print(f"{c}: {n[c].value_counts().sort_index().to_dict()}")
print(f"max possible risk_raw with V = 1: {(5 * 5 * 1) ** (1 / 3):.2f}; observed max {n.risk_raw.max():.2f}")
print(f"within-region vulnerability vs exposure: {rho(n.vuln_raw, n.exposed_medhigh_pct)}")

print("\n== Finance")
y = f[f.fiscal_year == 2025]
outside = F[(F.fiscal_year == 2025) & ~F.psgc.isin(n.index) & (F.check_floor != "no_data")]
print(f"2025 at the floor outside NCR: {(outside.check_floor == 'at_floor').mean():.1%} (n = {len(outside)})")
print(f"2025 NCR share: median {y.ldrrmf_share_ari_pct.median():.2f}%, range "
      f"{y.ldrrmf_share_ari_pct.min():.1f}-{y.ldrrmf_share_ari_pct.max():.1f}%")
print("NCR floor status by year:\n", pd.crosstab(f.fiscal_year, f.check_floor).to_string())
print(f"2023-2025 share vs exposure: {rho(n.share, n.exposed_medhigh_pct)}")
print("QRF at 30% (+-0.5 pp), % of NCR LGUs:",
      (f.check_qrf == "pass").groupby(f.fiscal_year).mean().mul(100).round(0).to_dict())
g = f.groupby("fiscal_year").agg(unspent=("unspent", "sum"), approp=("ldrrmf_approp", "sum"))
print("unspent PHP B:", (g.unspent / B).round(2).to_dict())
print(f"2025: {g.unspent[2025] / g.approp[2025]:.1%} of PHP {g.approp[2025] / B:.2f}B unspent")
print(f"70% fund used 2023-2025: {hi.sum()} LGUs >= 35% exposed median {n.util[hi].median():.0f}% vs "
      f"{(~hi).sum()} others {n.util[~hi].median():.0f}%")

print("\n== Who holds the exposure vs where the money goes")
for label, s in [("residents", n.ex_pop), ("exposed residents", n.exposed), ("LDRRMF 2023-2025 avg", n.approp),
                 ("DPWH 2018-2025", n.dpwh)]:
    print(f"  {hi.sum()} most exposed LGUs hold {s[hi].sum() / s.sum():.1%} of NCR {label}")
per_exposed = n.fund70 / n.exposed
print(f"70% fund per exposed resident (2023-2025 avg): PHP {per_exposed.min():,.0f}-{per_exposed.max():,.0f}, "
      f"median {per_exposed.median():,.0f}; vs exposure share: {rho(per_exposed, n.exposed_medhigh_pct)}")
print(f"DPWH contract value vs exposed residents: {rho(n.dpwh, n.exposed)}; "
      f"LDRRMF vs exposed residents: {rho(n.approp, n.exposed)}; LDRRMF vs residents: {rho(n.approp, n.ex_pop)}")
d = P[P.psgc.isin(n.index) & P.infra_year.between(2022, 2024)].cost.sum()
l = f[f.fiscal_year.between(2022, 2024)].ldrrmf_approp.sum()
print(f"2022-2024: DPWH PHP {d / B:.1f}B vs LDRRMF PHP {l / B:.1f}B ({d / l:.1f}x)")
