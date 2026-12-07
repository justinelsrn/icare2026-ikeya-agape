# AGAPe: LGU disaster budget decision support

## 1. Project Title and Overview

**AGAPe** helps LGU Budget Offices and Local DRRM Offices **monitor, evaluate and improve** how they budget the Local DRRM Fund (LDRRMF). It checks budgets against RA 10121, profiles disaster hazard, exposure and vulnerability, and suggests an allocation and the structural works the 70% fund can pay for, sized with historical DPWH costs. Outputs are advisory, with legal citations; they are not legal rulings.

### Decision Support System (DSS) overview

**Users.** The DSS is for Local Budget Offices and Local DRRM Offices of cities and municipalities when they prepare the Local DRRM Fund (LDRRMF), and for DILG, OCD and BLGF staff who review it. AGAPe joins public BLGF, DPWH, PSA and UPRI Project NOAH data, and each LGU panel answers three questions:

| Tab | Question | What it shows |
|---|---|---|
| **Monitor** | Did the LGU follow the rules? | Five checks for any year from 2018 to 2025, each with its legal basis: at least 5% of regular income (RA 10121 Sec. 21; ARI per the RA 11964 IRR), a 30% Quick Response Fund (JMC 2013-1), use of the 70% fund, idle funds, and budgeting at the floor for 3 or more years. |
| **Evaluate** | What is the LGU budgeting for? | Hazard, exposure, vulnerability and risk classes (1–5), and the DPWH flood-control works completed in the LGU. |
| **Learn** | What should next year's plan be? | Checks a draft budget, recommends the higher of the proposal and the 5% floor, and splits the 70% fund using a published rule table based on hazard and vulnerability. It lists eligible works with typical costs, build times and the number of residents they could protect, and marks the non-structural measures that the LGU's own data make a priority. |

**Map.** The home map covers all 1,634 cities and municipalities. It shows the 5% check, the fund's share of income, use of the 70% fund, unspent funds, vulnerability and flood hazard (NOAH 100-year map in Metro Manila, 25-year map elsewhere), and, for Metro Manila, exposure and risk. DPWH project locations can be shown as an overlay.

**Advisory.** Learn exports a one-page printable advisory for the Local Budget Call or the Local DRRM Council. It holds the checks, the allocation, the risk basis and the options, each with its citation and data source.

```mermaid
flowchart LR
  A[BLGF · DPWH · PSA · NOAH · Meta] --> B[Pipeline] --> C[(Processed tables)] --> D[FastAPI] --> E[Map + Monitor / Evaluate / Learn] --> F[Printable advisory]
```

**Coverage.** Budget checks and vulnerability cover every city and municipality, and flood hazard covers every LGU with a NOAH flood map (1,033 of 1,634; 25-year map outside Metro Manila). Exposure, risk, landslide and storm surge cover the 17-LGU Metro Manila pilot. Provinces are not assessed.

**Safeguards.** Results are advisory indicators with citations, not legal rulings or audit findings. Exact ₱0 values are marked "for review" because they may be reporting gaps. AGAPe ranks no work above another, because the impact test found no reliable effect to rank them by. Policy thresholds sit in one backend file and are served by `GET /policy`, so a rule change is a single edit.

## 2. Team Members

iKEYa

Cassandra Jenelle M. Bansale
Enrique Andrei U. Fuerte
John Erwin C. Larosa
Justine Eusebio L. Soriano

## 3. Policy Overview

_TODO: governance gap and recommendations R1–R5._

## 4. Technology Stack

| Layer | Stack |
|---|---|
| Frontend (`frontend/`) | Next.js 16 (App Router, TypeScript), Tailwind CSS v4, MapLibre GL |
| Backend (`backend/`) | Python, FastAPI, pandas, pyarrow |
| Data processing | Python scripts (pandas, geopandas) producing parquet/CSV tables |

## 5. Methodology

Every parameter in the app comes from a public table, through one of the formulas below. The code is in `backend/pipeline/` (tables), `backend/data/reference/` (vulnerability) and `backend/app/domain/` (checks and advice), and every threshold is in `backend/pipeline/config.py`. Each formula is either taken from a law or a published method, cited next to it, or marked **own construction** with the reasoning behind it. Notation: $i$ is a city or municipality (LGU), $t$ a fiscal year.

### Data and joins

| Data | Source, period | Grain | Used for |
|---|---|---|---|
| LDRRMF appropriations and expenditures (70% fund, QRF) | BLGF, 2018–2025 | LGU × year | Monitor checks, allocation |
| Annual Regular Income (ARI) and its parts | BLGF, 2018–2025 | LGU × year | 5% base, revenue projection, fiscal capacity |
| Flood-control contracts with type, cost, dates and coordinates | BetterGov flood-control file joined to DPWH contracts by `contract_id`, 2018–2025 | contract | Cost table, project map, build times |
| Flood (5/25/100-yr), landslide and storm-surge (SSA 1–4) hazard maps | UPRI Project NOAH, by province | polygon | Hazard |
| Population per 30 m cell (total, 60+, under 5) | Meta High Resolution Population Density Maps, 2020 | grid point | Exposure |
| Census indicators | PSA 2020 Census of Population and Housing, via OCHA HDX | LGU | Sensitivity, adaptive capacity |
| Poverty incidence | PSA City/Municipal Small Area Estimates 2021; PSA official 2021 estimates for cities not in the SAE | LGU | Sensitivity |
| Construction materials price index | PSA CMWPI, NCR, 2018 = 100 | year | Costs in 2025 prices |
| Boundaries | HDX COD-AB | LGU polygon | Map, spatial joins |

- **BLGF to PSGC.** BLGF files carry names, not codes. Names are normalized (case, "City of", Ñ, Sto./Santo and similar aliases) and matched within the province, then within a renamed or split province (for example Maguindanao), then by a name that is unique nationally. All 2,196 BLGF spellings match. The match method is kept in `lgu_crosswalk.csv`.
- **Census to PSGC.** Census tables join on the PSA 9-digit code; the HDX lookup sheet gives the 10-digit PSGC.
- **Map codes.** Each LGU is matched to its boundary code by province and name.
- **Spatial joins.** DPWH contracts are placed in an LGU by point-in-polygon on their coordinates; contracts without valid coordinates are dropped. Hazard polygons are cut by LGU boundaries, and population points are assigned to the hazard level of the polygon they fall in.
- **Scope.** Cities and municipalities only. A province's own LDRRMF is excluded.

### Monitor: compliance checks (M1–M5)

Each year, BLGF reports the LDRRMF appropriation $A_{i,t}$, the 70% fund $A^{70}_{i,t}$ and the QRF $A^{QRF}_{i,t}$, their expenditures $X$, and the Annual Regular Income $R_{i,t}$.

**M1. At least 5% of regular revenue.** RA 10121 Sec. 21 sets the LDRRMF at no less than 5% of estimated revenue from regular sources. The base is ARI as defined in the RA 11964 IRR: regular-source revenue actually realized, including the NTA.

$$s_{i,t} = 100\cdot\frac{A_{i,t}}{R_{i,t}},\qquad \text{M1}=\begin{cases}\text{below} & s<4.75\\ \text{at the floor} & 4.75\le s\le 5.25\\ \text{above} & s>5.25\end{cases},\qquad \text{shortfall}=\max\left(0,\ 0.05\,R_{i,t}-A_{i,t}\right)$$

The ±0.25 pp band is **own construction**. The law applies 5% to the revenue *estimate* made at budget time, but BLGF publishes only realized ARI. An LGU that budgets exactly 5% of an estimate that misses realized revenue by up to ±5% shows a share of $5/(1\pm0.05)\approx 4.76$–$5.26\%$, so the band absorbs that timing error and shows budgeting at the legal minimum. Known limitations gives the evidence for the same-year base.

**M2. 30% Quick Response Fund** (RA 10121 Sec. 21; NDRRMC-DBM-DILG JMC 2013-1):

$$q_{i,t}=100\cdot\frac{A^{QRF}_{i,t}}{A_{i,t}},\qquad \text{pass if } |q_{i,t}-30|\le 0.5$$

The ±0.5 pp tolerance (**own construction**) allows for peso rounding in reported amounts.

**M3. Use of the 70% fund (mitigation and preparedness):**

$$u_{i,t}=100\cdot\frac{X^{70}_{i,t}}{A^{70}_{i,t}},\qquad \text{flag if } u_{i,t}<50$$

**M4. Idle funds** flags an LGU when $u<50$ in at least 2 of the last 3 years. It reports the unspent amount:

$$U_{i,t}=\max\left(0,\ A_{i,t}-X_{i,t}\right)$$

The 50% threshold is **own construction**: when most of the fund is still unspent at year end, it is idle. RA 10121 Sec. 21 sends unexpended LDRRMF to a special trust fund that reverts to the general fund after 5 years. An exact ₱0 against a funded 70% fund is shown "for review", not flagged, because it may be a reporting gap.

**M5. Budgeting at the floor** flags 3 or more straight years with $|s_{i,t}-5|\le 0.25$. Three years (**own construction**) is one full term of local elective officials (1987 Constitution Art. X Sec. 8), so a flag means the fund was set at the minimum for a whole term instead of being sized to the LDRRM plan.

**Benchmarks** are medians and totals over cities and municipalities in the same province, region, peer group and nation. A peer group is LGU type (city or municipality) × quintile of latest ARI within that type (**own construction**). BLGF's income class is blank from 2023, so ARI stands in for it.

### Evaluate: hazard, exposure, vulnerability and risk

The structure follows the IPCC AR5 risk framing: risk arises from hazard, exposure and vulnerability, and vulnerability combines sensitivity with a lack of capacity to cope and adapt (IPCC 2014, WGII, Glossary). The aggregation follows the INFORM Risk Index (European Commission JRC, *INFORM: Concept and Methodology*, 2017), which combines its dimensions with a geometric mean. The indicators, cut-offs and weights are ours.

**Hazard** (NOAH levels $\ell\in\{1,2,3\}$ = low, medium, high). For each LGU and layer, the pieces of every province map that covers it are unioned per level, and where maps overlap the higher level wins. Areas are measured in UTM 51N:

$$H_i = 100\cdot\frac{\text{area}\left(Z_{i,2}\cup Z_{i,3}\right)}{\text{area}(i)}$$

$Z_{i,\ell}$ is the land in LGU $i$ at level $\ell$ of the NOAH flood map. Metro Manila uses the 100-year map. Outside Metro Manila the map uses the 25-year map, the most severe NOAH flood scenario processed nationwide, so those values understate 100-year hazard. LGUs that no NOAH flood map covers are blank, not 0. Medium and high levels are counted together and low is left out (**own construction**), so the measure tracks land NOAH rates above low hazard.

**Exposure** (Metro Manila pilot). With $p_k$ the Meta 2020 population of grid point $k$ in LGU $i$:

$$E_i = 100\cdot\frac{\sum_{k\in Z_{i,2}\cup Z_{i,3}} p_k}{\sum_{k\in i} p_k}$$

The same sum over the 60+ and under-5 layers gives the older people and young children exposed. Exposure counts people where they live, not where they work.

**Hazard and exposure classes** use fixed cut-offs (**own construction**):

$$\text{class}(x)=1,2,3,4,5\quad\text{for}\quad x<10,\ \ 10\le x<20,\ \ 20\le x<35,\ \ 35\le x<50,\ \ x\ge 50\ (\%)$$

The cut-offs are fixed, not quintiles, so a class means the same share of land or people in every LGU and survives adding LGUs. They are narrower at the low end, where most LGUs sit, and spread the 17 pilot LGUs over classes 2–5.

**Vulnerability** (all 1,634 LGUs). Each indicator $x_j$ becomes a national quintile score; $\text{rank}_\text{pct}$ is the percentile rank among all LGUs:

$$q_j(i)=\left\lceil 5\cdot \text{rank}_\text{pct}\left(x_j(i)\right)\right\rceil\in\{1,\dots,5\}$$

| Pillar | Indicators $x_j$ (higher = more of it) | Source |
|---|---|---|
| Sensitivity $S$ | poverty incidence 2021; age dependency ratio (0–14 and 65+ per 100 aged 15–64); average household size; % aged 5+ with moderate or severe difficulty walking or climbing; % homes with light or makeshift outer walls; % with light or makeshift roofs | PSA SAE 2021; PSA 2020 CPH (HDX) |
| Adaptive capacity $AC$ | % households with improved sanitation; % with improved drinking water; ARI per person (2024 ARI ÷ 2020 population); own-source revenue share (locally sourced ÷ ARI, 2024) | PSA 2020 CPH (HDX); BLGF |

$$S_i=\frac{1}{|J_S|}\sum_{j\in J_S} q_j(i),\qquad AC_i=\frac{1}{|J_{AC}|}\sum_{j\in J_{AC}} q_j(i),\qquad V^{\text{raw}}_i=\frac{S_i+\left(6-AC_i\right)}{2},\qquad V_i=q\left(V^{\text{raw}}_i\right)$$

Averages use the indicators an LGU has, so a missing indicator never blanks the score. $6-AC$ turns capacity into *lack* of capacity on the same 1–5 scale, as in IPCC AR5 and INFORM.

Equal weights and quintile scores are **own construction**. No outcome data exist to calibrate weights, and equal weighting is the usual default in that case (OECD and JRC, *Handbook on Constructing Composite Indicators*, 2008). Ranks keep skewed indicators such as income per person from dominating, and quintiles give the 1–5 scale of the other classes. The cost is that small differences near a cut-off can move a class.

All 17 Metro Manila LGUs fall in national class 1. The pilot therefore also ranks them within the region: $V^{\text{NCR}}_i=q(V^{\text{raw}}_i)$ over the 17 LGUs.

**Risk** (Metro Manila pilot) is the geometric mean of the three classes, as in INFORM:

$$\text{Risk}_i=\left(H^{\text{class}}_i\cdot E^{\text{class}}_i\cdot V_i\right)^{1/3},\qquad \text{risk class}=\text{round}\left(\text{Risk}_i\right)$$

A geometric mean is non-compensatory: a very low value on one part pulls risk down, and a high hazard cannot be offset by low exposure. Because every NCR LGU has national $V=1$, risk there cannot exceed $(5\cdot 5\cdot 1)^{1/3}\approx 2.92$. Finding 7 below discusses this.

**Not shown in the app: the risk-vs-spending gap.** Need is the percentile rank of risk (NCR) or $V^{\text{raw}}$ (elsewhere) in the comparison set. Effort is the mean percentile rank of $s$ and $u$ averaged over 2023–2025. Gap = need − effort, from −100 to 100. Known limitations explains why it was dropped.

### Learn: the next year's plan

**Revenue estimate.** The Local Finance Committee's estimate is used when the user enters one. Otherwise the app projects the latest ARI $R_T$ forward $k$ years at the mean growth $\bar g$ of the last 3 years, with $\bar g$ capped between −10% and +25% (**own construction**, a guard against one-off years):

$$\hat R_{T+k}=R_T\left(1+\bar g\right)^k$$

**Recommended LDRRMF and QRF.** Risk never scales the peso total:

$$A^{\star}=\max\left(A^{\text{proposed}},\ 0.05\,\hat R\right),\qquad A^{QRF}=0.30\,A^{\star},\qquad A^{70}=0.70\,A^{\star}$$

The 5% floor is from RA 10121 Sec. 21 and the 30/70 split from JMC 2013-1.

**Thematic split of the 70% fund** (rule table A7, **own construction**). The row is the worst hazard class in the plan: low (class 1–2), medium (3) or high (4–5). For Metro Manila flood the exposure class sets it; elsewhere, the land share in medium or high NOAH zones. The column is whether vulnerability is high (class 4–5). Shares of the 70% fund for prevention and mitigation / preparedness / rehabilitation and recovery:

| Hazard band | Vulnerability 1–3 | Vulnerability 4–5 |
|---|---|---|
| Low | 30 / 50 / 20 | 25 / 55 / 20 |
| Medium | 40 / 40 / 20 | 35 / 45 / 20 |
| High | 50 / 30 / 20 | 45 / 35 / 20 |

The reasoning: more hazard moves money to works that reduce exposure. Higher vulnerability keeps more in preparedness (early warning, evacuation, prepositioned relief), because vulnerable households gain most from it. Rehabilitation is fixed. BLGF publishes no thematic breakdown to calibrate against, which is why this is a rule table, not a benchmark. Hazards at class 2 or more are pre-ticked in the plan form.

**Intervention cost table.** Each DPWH flood-control contract is grouped by type of work, and its cost $c$ awarded in program year $y$ is restated to 2025 prices with the PSA CMWPI (NCR, 2018 = 100):

$$c^{2025}=c\cdot\frac{\text{CMWPI}_{2025}}{\text{CMWPI}_{y}}$$

The table reports the 25th, 50th and 75th percentiles per type, with nominal values kept alongside. Each work is labelled against the prevention-and-mitigation amount $M$ from the split (**own construction**):

- "fits the LDRRMF" if $P_{25}\le M$
- "needs co-financing" if $P_{25}\le 5M$
- otherwise "national scale"

The 5× multiple matches the 5 years an unspent LDRRMF balance can stay in the special trust fund before it reverts (RA 10121 Sec. 21). A work within 5× the yearly amount can be paid for by saving over that period or with co-financing.

Build times are the medians of planned and actual days for contracts completed from July 2022 to May 2025. Late shares are a lower bound, because works still running late are not yet in the data.

**Potential beneficiaries** are residents in medium or high 100-year flood zones for structural flood works (Metro Manila), otherwise the LGU population as an upper bound. People below the poverty line are $\text{people}\times$ poverty incidence. All counts are rounded to 100.

**Non-structural priorities** (JMC 2013-1 eligible uses, **own construction** triggers in `app/domain/priorities.py`) are marked when one rule fires:
- *Early warning:* hazard class 3 or more, with high vulnerability or adaptive capacity class 1–2.
- *Evacuation readiness:* a top-quintile housing, mobility or poverty indicator, sensitivity class 4–5, or exposure class 4–5.
- *Drills and training:* high vulnerability or weak adaptive capacity.
- *Hazard mapping:* a hazard in the plan with no NOAH map, or no count of people in hazard zones.
- *Risk transfer:* hazard class 4–5 and an own-source revenue share in the bottom two quintiles.

No peso amounts are given, because there is no open cost data for these items.

### Assumptions in brief

- BLGF figures are taken as reported. Pesos are nominal except intervention costs.
- Census indicators are 2020, poverty 2021 and fiscal capacity 2024.
- Hazard is NOAH's modelled maps, not observed floods.
- Every class and threshold marked own construction is a documented design choice and lives in one config file, so it can be changed in one place.
- The app gives advisory indicators, not legal findings.

### Known limitations

- **5% rule base: same-year Annual Regular Income (resolved; a timing gap remains).** RA 10121 Sec. 21 sets the LDRRMF at no less than 5% of *estimated* revenue from regular sources. The DSS uses BLGF's same-year Annual Regular Income (ARI), which the RA 11964 IRR defines as regular-source revenue actually realized on a cash basis, including the NTA and shares in national wealth, excise, VAT and ecozone taxes, excluding non-recurring receipts, computed from the Statement of Receipts and Expenditures submitted to BLGF. A sensitivity check on 2018–2025 cities and municipalities supports this base:
  - BLGF's ARI matches that definition: it equals local sources + NTA + other national shares + interest in every row (NTA 64.0%, local sources 31.8%, other shares 3.8%, interest 0.4%).
  - LGUs budget against it: 25.1% of LGU-years put the LDRRMF within ±0.05 pp of 5% of same-year ARI (median 4.98%), in every year (21–32%), versus 2.3% for prior-year ARI and 1.0% for ARI two years earlier.
  - A prior-year proxy for the estimate would mislead: it misses the realized ARI by a median 11.2% (within 10% only 46.4% of the time) and would raise the pass rate from 43.4% to 76.6%.
  
  The residual gap is timing: the budget is set on an estimate, and 73.8% of LGU-years sit within ±0.5 pp of 5%. The 5% check therefore has three statuses: below the floor (< 4.75% of ARI), at the floor (4.75–5.25%, which also makes budgeting at the legal minimum visible) and above the floor (> 5.25%); in 2025, 237 cities and municipalities are below, 1,125 at and 266 above the floor (6 have no data). Results are labeled indicators, and the Improve tab takes the Local Finance Committee's estimate when an LGU has it.
- **Exact ₱0 spending is shown "for review".** 451 city/municipality-years (271 LGUs) report exactly ₱0 spent from a funded 70% fund, from 106 in 2018 to 26 in 2025 (Manila reports ₱0 for 2024 and 2025). An exact zero can be a reporting gap, so the use-of-fund and idle-funds checks show "For review" with that note, not "Needs attention", and the numbers stay as BLGF reports them. The benchmarks' idle-funds share still uses the reported values.
- **Disaster-fund share map uses fixed bands.** > 6%, 5.25–6%, 4.75–5.25% (the 5% check's "at the floor"), 4–4.75% and < 4%, the same every year. Yearly quintiles were only about 0.1 points wide because most LGUs budget close to 5%.
- **The risk-vs-spending gap score was dropped from the app:** NCR vulnerability is constant, ordinal classes were multiplied, and peer-relative rankings of named LGUs were judged too unreliable.
- **Pesos are nominal by design, except intervention costs (2025 prices).** The 5% floor, the 70/30 split and the use of the 70% fund compare amounts from the same year, so inflation cancels out. The revenue projection in Improve also stays nominal, because LGUs budget in current pesos and the 5% floor applies to that nominal estimate. Intervention cost ranges pool DPWH contracts awarded 2018–2025, so each contract is restated to 2025 prices: cost × index(2025) ÷ index(award year), with nominal values kept alongside. The index is PSA's Construction Materials Wholesale Price Index (CMWPI) in NCR, All Items, 2018 = 100, annual averages (2018: 100.0, 2022: 115.3, 2025: 122.1), from `backend/pipeline/reference/price_index.csv`. It measures NCR wholesale prices and is applied to contracts nationwide. Restating raised median costs by 2–9% (e.g. flood mitigation structure ₱49.0M → ₱51.0M, revetment ₱60.3M → ₱65.9M). Construction materials prices rose less than consumer prices over 2018–2025 (+22.1% vs +28.2% for the general CPI), so an earlier CPI-based restatement overstated costs by 2–5%. The per-LGU project chart in Evaluate shows nominal pesos, as contracted.
- **The 70% fund split is a rule table, not a benchmark (A7).** BLGF has no thematic breakdown, so `/advise` keeps rehabilitation and recovery at 20% and picks prevention/mitigation vs preparedness from the worst hazard in the plan and vulnerability. Shares of the 70% fund: low hazard (class 1–2) 30/50/20, or 25/55/20 at vulnerability 4–5; medium (class 3) 40/40/20 or 35/45/20; high (class 4–5) 50/30/20 or 45/35/20. The hazard row is the exposure class (residents in medium or high 100-year flood zones) for Metro Manila flood, otherwise the share of land in medium or high NOAH zones (<10/10–20/20–35/35–50/>50% → class 1–5). For NCR, vulnerability is ranked within Metro Manila. Hazards at class 2 or more are pre-ticked in the plan form (flood if none). Risk never scales the peso total: the recommendation stays the higher of the proposal and the 5% floor.
- **Cities and municipalities only.** Provincial governments' own LDRRMF is excluded; province, region and national figures are aggregates of their cities and municipalities, for comparison.

### Impact evidence (tested, not shown in the app)

We tested whether DPWH flood-control works reduced disaster impacts, so that the advisory could say which works pay off. For each project type, a before-after / difference-in-differences comparison looked at families affected by typhoons and monsoon floods (DSWD DROMIC, cleaned by [sakuna](https://github.com/OrcaDS/sakuna), CC BY 4.0), from 3 years before to 2 years after a town's first completed project of that type, against same-province towns without one yet (log scale).

**Result: inconclusive.** Pooled over all flood-control works, affected families changed by −14% (95% CI −34% to +11%; 386 towns vs 1,035 comparison towns). Every one of the seven project types also showed no clear change (confidence intervals crossing zero, e.g. flood mitigation structures −17%, −34% to +6%). Likely reasons:

- **Short follow-up:** at most 2 years after completion.
- **Targeting:** projects go to towns that already flood, so treated and comparison towns differ.
- **Spillover:** works upstream also protect towns downstream, including comparison towns.
- **Storm-to-storm variation:** one strong typhoon swamps any trend over a few years.
- **What DROMIC counts:** affected families reflect DSWD response and reporting, not physical damage.

Because no estimate is reliable enough to steer a budget, the app does not show it: the advisory lists the works the 70% fund can pay for, with typical costs, and recommends none over another. The `/evidence` endpoint and pipeline remain in the backend for reference.

**Policy implication:** effects of flood-control spending can only be measured if LGUs and DPWH record project completion with PSGC codes and track outcomes (affected families, damage) in the areas served. This is a systemic data gap, not a finding about any project, LGU or contractor.

## 6. Insights and Analyses

The insights focus on Metro Manila. It is the only region where every part of the method is available: hazard, exposure, vulnerability, risk and eight years of BLGF finance.

| Data | Period | n |
|---|---|---|
| BLGF LDRRMF and ARI | 2018–2025; most findings use 2022–2025, when all 17 LGUs report | 11–17 LGUs a year |
| NOAH 100-year flood, storm surge (SSA 4) and landslide maps | as published | 17 LGUs |
| Meta population | 2020 | 13.13M residents |
| DPWH flood-control contracts placed in NCR by coordinates | program years 2018–2025, mostly 2022–2024 | 17 LGUs |

How to read the findings:
- Every number is re-derived from `backend/data/processed` by [`docs/figures/ncr_findings.py`](docs/figures/ncr_findings.py), and the charts by [`docs/figures/make_figures.py`](docs/figures/make_figures.py).
- Findings are aggregates over unnamed LGUs: exploratory, systemic indicators, not findings about any LGU.
- With 17 LGUs, a rank correlation (Spearman ρ) below about 0.5 in absolute value is within chance, so weak correlations are read as "no clear relationship".
- Pesos are nominal.

### Key empirical findings from the Metro Manila pilot

In Metro Manila, 4.04M of 13.13M residents (31%) live in medium or high 100-year flood zones, and 2.06M of them are in such zones already on the 5-year map, so flooding is recurring rather than rare. Disaster budgets appear tied to the 5% legal floor and to income rather than to flood risk. In 2025, 4 of NCR's 17 LGUs budgeted at the floor (4.75–5.25% of regular income), 9 above and 4 below. Their 2023–2025 share shows no clear relationship with flood exposure (Spearman ρ = −0.14, n = 17), and 4 to 7 were below 5% each year from 2022 to 2025 (**R2**). The six LGUs with 35% or more of residents in flood zones hold 49% of NCR's exposed residents but receive 30% of its LDRRMF. They also spent a median 41% of their 70% fund in 2023–2025, against 72% for the other eleven (**R3**). Across NCR, ₱3.8–4.6B went unspent each year from 2022 to 2025, 49% of the ₱9.15B budgeted in 2025 (including the standby QRF), and BLGF's totals cannot show whether it is reserved or idle (**R1**). National works dominate. DPWH flood-control contracts in NCR totalled ₱48.0B in 2022–2024, 2.1 times the LGUs' LDRRMF, and they track exposed residents more closely (ρ = 0.77). Yet no public identifier links them to local plans, and a national impact test was inconclusive (−14%, 95% CI −34% to +11%; 386 vs 1,035 towns) (**R4**, **R5**). A national vulnerability index places all 17 LGUs in class 1, which caps the hazard × exposure × vulnerability risk score at class 3. Storm surge covers 15% of NCR land in 9 LGUs, which a flood-only risk class misses. With 17 LGUs, nominal pesos and modelled hazard maps, these are exploratory, systemic signals, not findings about any LGU (see [Known limitations](#known-limitations)).

![LDRRMF share of income, 2025](docs/figures/share-of-income-2025.png)

![Shares of residents, exposed residents, LDRRMF and DPWH contracts held by the most exposed LGUs](docs/figures/exposure-vs-funding-shares.png)

![Flood exposure vs 70% fund use](docs/figures/exposure-vs-fund-use.png)

![LDRRMF spent and unspent, NCR](docs/figures/ncr-ldrrmf-spent-unspent.png)

![DPWH flood-control contracts vs LDRRMF, NCR](docs/figures/dpwh-vs-ldrrmf.png)

<details>
<summary>The eight findings in detail, with caveats</summary>

**1. Allocation follows the legal floor, not risk.**
- *Outside NCR:* in 2025, 70% of the 1,611 cities and municipalities with data budgeted within 4.75–5.25% of regular income.
- *In NCR:*
  - the share is more spread (2025 median 5.33%, range 3.1–7.4%);
  - its 2023–2025 average shows no clear relationship with flood exposure (Spearman ρ = −0.14, n = 17);
  - 4 to 7 of the 17 LGUs were below 5% of same-year income in each year from 2022 to 2025.
- *QRF:* in 2021–2024, 82–94% of NCR LGUs set the Quick Response Fund at exactly 30% (71% in 2025).
- *Reading:* the 5% rule works as a target, not a minimum, so the budget is not sized to local risk (**R2**).
- *Caveat:* the 5% check uses realized income, not the budget-time estimate (see [Known limitations](#known-limitations)).

**2. About half the fund goes unspent.**
- NCR LGUs left ₱3.8–4.6B unspent each year from 2022 to 2025, 49% of the ₱9.15B budgeted in 2025.
- Unspent balances move to a trust fund, but BLGF publishes only totals, so no one can tell whether the money is reserved for a purpose or idle (**R1**, **R3**).
- *Caveat:* the unspent amount includes the 30% QRF, which is meant to stay on standby until a disaster.

**3. The most exposed LGUs use the least.**
- From 2023 to 2025, the six LGUs with 35% or more of residents in flood zones spent a median 41% of their 70% mitigation fund, against 72% for the other eleven.
- With six LGUs, this is a signal for technical assistance, not a measured effect (**R3**).

**4. National flood works dwarf local budgets and are planned separately.**
- From 2022 to 2024, DPWH flood-control contracts in NCR totalled ₱48.0B, 2.1 times the LGUs' combined LDRRMF of ₱23.1B.
- No public identifier links these works to local DRRM plans, and our national impact test (386 towns with works vs 1,035 without) was inconclusive (−14%, 95% CI −34% to +11%) (**R4**, **R5**).

**5. Half the flood-exposed residents live in six LGUs that get under a third of the disaster fund.**
- The six LGUs with 35% or more of residents in medium or high flood zones hold:
  - 29% of NCR's residents;
  - 49% of its flood-exposed residents;
  - 30% of its LDRRMF (2023–2025 average);
  - 44% of DPWH flood-control contract value (2018–2025).
- The LDRRMF is 5% of income, so it tracks how many people an LGU has more closely than how many are exposed:
  - LDRRMF vs residents: ρ = 0.77;
  - LDRRMF vs exposed residents: ρ = 0.59.
- DPWH contract value tracks exposed residents (ρ = 0.77).
- The LDRRMF per resident does not rise with the exposure share (ρ = −0.06). The 70% fund per exposed resident therefore ranges from ₱342 to ₱5,509 a year (median ₱1,287), and is lower where a larger share of residents is exposed (ρ = −0.55).
- *Caveat:*
  - the per-exposed-resident gap partly follows from the definition;
  - richer LGUs may protect residents through other budget lines;
  - n = 17.

**6. Flood exposure is recurring, not rare.**
- Of the 4.04M residents in medium or high zones on the 100-year map, 2.06M are in such zones already on the 5-year map, and 3.48M on the 25-year map.
- 1.16M live in high-hazard zones.
- Among residents in any 100-year flood zone are 343,000 people aged 60+ (46% of NCR's 60+) and 568,000 children under 5 (43%), groups that often need help to evacuate.
- Where more land is flood-prone, more people are exposed (ρ = 0.90). In 10 of 17 LGUs, the share of residents exposed is higher than the share of land exposed.
- *Reading:* a large part of the fund's purpose is yearly preparedness, not only rare-event recovery.
- *Caveats:*
  - NOAH's return-period maps are separate model runs;
  - Meta counts people where they live, not where they work.

**7. A national vulnerability index cannot tell Metro Manila LGUs apart, which compresses risk.**
- All 17 NCR LGUs are in national vulnerability class 1, because their housing, water, sanitation and fiscal capacity are better than the national norm.
- With $V=1$, risk $=(H\cdot E\cdot 1)^{1/3}$ cannot exceed 2.92, so NCR's risk classes are only 2 (12 LGUs) and 3 (5 LGUs), although hazard and exposure classes range from 2 to 5.
- Ranked within the region, vulnerability shows no clear relationship with flood exposure (ρ = 0.07): the most exposed LGUs are not the most socially vulnerable ones.
- *Reading:* one composite score hides two different targeting signals. That is why the Learn tab uses the exposure class and the within-region vulnerability class separately (rule table A7), not the risk class.

**8. Flood is not Metro Manila's only mapped hazard.**
- The worst storm-surge advisory (NOAH SSA 4) puts 15.3% of NCR land in medium or high surge hazard, across 9 coastal and bayside LGUs.
- Landslide hazard is negligible (1.25 km² of medium or high).
- Because the pilot's risk class is built from flood alone, plans in those 9 LGUs should also consider storm surge; the Learn tab pre-ticks it where 10% or more of the land is in medium or high zones.
- *Caveat:* SSA 4 is a worst-case advisory scenario, not a return-period map.

</details>

## 7. Setup and Installation Guide

Prerequisites: Python 3.12+ and Node.js 20+.

**Backend** (Python virtual environment in `.venv/` at the repo root):

```bash
python -m venv .venv            # once, if .venv does not exist
.venv\Scripts\activate          # Windows; macOS / Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend
copy .env.example .env          # optional overrides (cp on macOS / Linux)
uvicorn app.main:app --reload --port 8000
```

Check http://localhost:8000/health and the interactive docs at http://localhost:8000/docs.

**Frontend** (from `frontend/`):

```bash
npm install
copy .env.example .env.local    # sets NEXT_PUBLIC_API_BASE_URL
npm run dev
```

Open http://localhost:3000. The home page shows a green "API" badge when the backend is reachable. The design system is at `/design`.

**Configuration**

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | frontend | `http://localhost:8000` | Backend URL (inlined at build time) |
| `DSS_CORS_ORIGINS` | backend | `["http://localhost:3000"]` | Allowed frontend origins (JSON list) |
| `DSS_DATA_DIR` | backend | `data/processed` | Folder of processed tables loaded at startup |

## 8. Data Source(s)

| Source | Use | Link | License |
|---|---|---|---|
| BLGF LDRRMF and Annual Regular Income (starter data) | Compliance, utilization, fiscal capacity | ICARE 2026 data repository | Repository terms |
| BetterGov DPWH contracts and Flood Control (starter data) | Intervention costs, project timing | ICARE 2026 data repository | Repository terms |
| UPRI Project NOAH hazard maps (flood 5/25/100-yr, landslide, storm surge), nationwide by province; derived per-LGU tables and NCR overlays in `backend/data/processed` (`python -m pipeline.build_hazard`) | Hazard | https://noah.up.edu.ph | ODbL |
| Meta High Resolution Population Density Maps 2020 | Exposure | https://data.humdata.org/dataset/philippines-high-resolution-population-density-maps-demographic-estimates | CC BY 4.0 |
| PSA 2020 Census tables via OCHA / HDX | Sensitivity and adaptive capacity indicators | https://data.humdata.org/organization/ocha-philippines | CC BY |
| HDX COD-AB Philippines boundaries | Map, spatial joins | https://data.humdata.org/dataset/cod-ab-phl | CC BY-IGO |
| PSA City/Municipal Small Area Poverty Estimates 2021; official 2021 poverty statistics | Poverty (sensitivity) | https://psa.gov.ph/statistics/poverty | PSA public statistics |
| sakuna (DSWD DROMIC, cleaned) | Impact outcomes | https://github.com/OrcaDS/sakuna | CC BY 4.0 |
| PSA Construction Materials Wholesale Price Index (CMWPI) in NCR, 2018 = 100 (Statistical Tables, October 2026) | Intervention costs in 2025 prices | https://psa.gov.ph/statistics/price-indices/cmwpi | PSA public statistics; cite PSA |

External sources are reported to the Organizing Committee with these links.

## 9. Video Pitch Presentation Link

_TODO: unlisted YouTube link._

## License

Code: MIT (see `LICENSE.md`). Data keeps its source license; see the table in `LICENSE.md`.
