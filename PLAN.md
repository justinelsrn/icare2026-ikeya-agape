# AGAPe: implementation plan and status

Last updated 2026-12-07. This plan describes what is built on `main`. For setup, data sources and the full methodology notes, see `README.md`, `backend/README.md` and `backend/pipeline/README.md`.

AGAPe helps LGU Budget Offices and Local DRRM Offices **monitor, evaluate and improve** how they budget the Local DRRM Fund (LDRRMF). Every result is an advisory with legal citations, not a legal ruling (COA, DBM, DILG and the courts rule).

## Status by phase

| Phase | Scope | Status |
|---|---|---|
| P1 | Data pipeline: BLGF → PSGC crosswalk, LGU-year finance table with checks M1–M5, peer groups, need / effort / gap scores, benchmarks, intervention costs, projects per LGU, map boundaries | Done |
| P2 | FastAPI backend: LGU search and panels, Monitor / Evaluate / Advise, map metrics, reference endpoints | Done |
| P3 | Frontend: national map with metric switcher, year slider and search; LGU panel with Monitor and Evaluate tabs | Done |
| P4 | Improve tab (plan form, "Check plan") and printable one-page advisory at `/lgu/[psgc]/plan` | Done |
| P5 | Impact evidence: stacked difference-in-differences on DSWD DROMIC × DPWH flood-control completions; Evidence sub-tab, chips in Improve and in the advisory | Done |
| Post-P5 fixes | Owner review fixes from 2026-12-06/07 (list below) | Done |
| P6–P8 | README sections still marked _TODO_: team, policy overview and recommendations R1–R5, methodology write-up, insights with charts, pitch video; "To address after P5" limitations | Not started |

## What is built

### Data pipeline (`backend/pipeline`, `python -m pipeline.run`)

- **Coverage:** 1,634 cities and municipalities, fiscal years 2018–2025. All 2,196 BLGF name spellings match a PSGC.
- **Finance:** LDRRMF, 70% fund and 30% QRF (appropriated and spent), Annual Regular Income (ARI), shares, utilization, unspent amounts.
- **5% rule base:** same-year ARI (RA 11964 IRR definition), backed by a sensitivity check (README §5).
- **Peer groups:** LGU type × quintile of latest ARI. Benchmarks are computed by province, region, peer group and nation.
- **Risk:** vulnerability (sensitivity + lack of adaptive capacity) for every LGU. Hazard, exposure and risk (H × E × V) for the 17 NCR LGUs only (UPRI NOAH, Meta population).
- **Gap score:** need minus spending effort, as percentile ranks among peers. Labelled exploratory.
- **Interventions:** DPWH flood-control cost quartiles by type; projects placed in towns, with no contractor names.
- **Impact evidence:** stacked DiD, effect on affected families with a 95% CI, pre-trend test and event study. The verdict is "not enough data" when there are fewer than 30 treated towns or the pre-trend p is below 0.05.

### API (`backend/app`)

| Endpoint | Purpose |
|---|---|
| `GET /lgus`, `/lgus/{psgc}` | Search; panel header with 1–5 class badges and the gap score |
| `GET /lgus/{psgc}/monitor?year=` | 2018–2025 history, checks M1–M5 for the selected year, peer / province / region / national comparisons |
| `GET /lgus/{psgc}/evaluate` | Hazard, exposure, sensitivity, adaptive capacity, need / effort / gap, projects by year |
| `POST /advise` | Plan checks P1 (5% floor) and P2 (30% QRF), recommended allocation, intervention menu with fit labels, 3–5 cited actions |
| `GET /evidence`, `/lgus/{psgc}/impacts` | Effect per intervention type; one town's yearly impacts (descriptive) |
| `GET /map/metrics`, `/map/metrics/{metric}?year=`, `/map/boundaries` | Map metrics with 1–5 classes (5 = most concern), legend counts and class value ranges |
| `GET /policy`, `/methodology`, `/interventions`, `/benchmarks` | Legal shares, thresholds and citations (one source for the frontend), methods, cost table, benchmarks |

**Monitor checks:**

| Check | Rule | Statuses |
|---|---|---|
| M1 | At least 5% of regular revenue | Below (< 4.75% of ARI), At the floor (4.75–5.25%), Above (> 5.25%). Legal basis: RA 10121 Sec. 21 |
| M2 | 30% Quick Response Fund | Meets rule / Needs attention. Legal basis: JMC 2013-1 |
| M3 | Use of the 70% fund | Exact ₱0 spending of a funded 70% fund shows "For review" with a reporting-gap note |
| M4 | Idle funds | Names the years checked; ₱0 years show "For review", not "Needs attention" |
| M5 | Budgeting at the floor | 3 or more consecutive at-the-floor years |

### Frontend (`frontend/`, Next.js 16)

- **Map home:** 9 metrics in the switcher:
  - 5% floor check
  - Disaster-fund share
  - 70% fund spent
  - Unspent LDRRMF
  - Vulnerability
  - Flood hazard (NCR only)
  - Flood exposure (NCR only)
  - Risk (NCR only)
  - Risk vs spending gap
- **Map behaviour:** year slider 2018–2025, LGU search and shareable URL state. The legend and tooltips name each class's value range and level of concern.
- **Disaster-fund share bands** (fixed, the same every year):
  - > 6%
  - 5.25–6%
  - 4.75–5.25% (at the floor)
  - 4–4.75%
  - < 4%

  2025 counts:

  | Band | LGUs |
  |---|---|
  | > 6% | 123 |
  | 5.25–6% | 143 |
  | 4.75–5.25% | 1,125 |
  | 4–4.75% | 192 |
  | < 4% | 45 |
  | Not assessed | 6 |
- **LGU panel tabs:**
  - **Monitor** follows the map's year. It shows the year's cards, the M1–M5 checks and trend charts against peer, region and national medians.
  - **Evaluate** has sub-tabs Hazard, Exposure, Vulnerability, Gap and Evidence, plus completed flood-control projects by year.
  - **Improve** holds the plan form: fiscal year, estimated revenue (projected from ARI unless entered), proposed total, QRF, trust-fund balance and hazards. Results update on "Check plan" and show plan checks, the recommended split, intervention options with evidence chips, non-structural options and next steps. Inputs are kept across tabs.
- **Printable advisory** at `/lgu/[psgc]/plan?fy=&rev=&total=&qrf=&tf=&hz=`:
  - paper theme
  - fits one A4 or Letter page (checked in Chrome and Edge)
  - Print / Save as PDF button
  - "Prepared by" and "Reviewed by" signature lines
- **Branding:** "AGAPe". The design system is at `/design`.

### Post-P5 fixes (2026-12-06/07)

- The 5% check shows "at the floor" for 4.75–5.25% instead of "pass".
- Peso amounts move up to the next unit (₱1.00B, not ₱1000.0M).
- `/advise` itself pads actions to at least 3. The intervention action has its own citation (JMC 2013-1 mitigation).
- Policy constants are served from `GET /policy` and no longer copied into the frontend.
- The plan form keeps its inputs across tabs. The evidence table no longer wraps badly, and the Gap tab shows the exploratory note once.
- QRF advice: the suggested QRF is based on the recommended total. When the total is raised to the floor, a note says to raise the QRF with it.
- The Monitor tab follows the map year (`?year=`). The idle-funds check names its years.
- Map legends and tooltips for low-is-concern metrics state the value range and the level of concern. The disaster-fund share map uses fixed bands.
- Exact ₱0 70%-fund spending (e.g. Manila 2024–2025) shows "For review", with "₱0 reported to BLGF" on the card and a matching action in the advisory.

## Known limitations

### Current (explained in the app and README §5)

1. **5% rule base is same-year ARI, not the estimated revenue RA 10121 names.**
   - No open dataset publishes each LGU's estimate.
   - The at-the-floor band (±0.25 pp) absorbs the timing gap.
   - The Improve tab accepts the Local Finance Committee's estimate.
2. **Exact ₱0 spending is shown "for review".**
   - 451 city/municipality-years across 271 LGUs report ₱0 spent from a funded 70% fund.
   - The gap score's effort and the benchmarks still use the reported values.
3. **Disaster-fund share map uses fixed bands,** not yearly quintiles.
4. **Cities and municipalities only.** Provincial governments' own LDRRMF is excluded. Province, region and national figures are aggregates of their cities and municipalities.
5. **Hazard, exposure and risk cover the 17 NCR LGUs only.** Elsewhere the gap score uses vulnerability as need.
6. **NCR vulnerability is class 1 nationally for all 17 LGUs.** The index has no density or informal-settlement indicators.
7. **Gap score is exploratory.** It mixes percentile ranks of need and effort among peers.
8. **Impact evidence is an average effect of a project type,** never an audit of a project or an LGU. Intervention costs are DPWH national contracts, not LGU-funded items.
9. **BLGF does not itemize what the LDRRMF is spent on,** so the allocation split is a rule-based template.

### To address after P5 (README §5)

10. **Amounts are nominal pesos.** There is no CPI deflation; the PSA CPI series is not bundled.
11. **The revenue projection is simple:** the 3-year average growth, clipped to −10%..+25% a year.
12. **BLGF "In Php Million" labels are wrong:** the values are raw pesos. Check this on any new release.
13. **An ARI of 0 (27 city/municipality-years) is treated as missing.** This has not been verified with BLGF.
14. **Processed data is not versioned.** Every clone must run the pipeline.
15. **The API imports `backend/pipeline` for thresholds,** so the pipeline must ship with the API.
16. **No automated tests.**

## Suggested improvements (backlog, not approved)

1. **"Use recommended amounts" button** in the Improve form: fills the recommended LDRRMF total and the 30% QRF so the plan can be re-checked in one click.
2. **Regional view of vulnerability for NCR:** show `vulnerability_class_within_region` (or add density and informal-settlement indicators), since all 17 NCR LGUs are class 1 nationally.
3. **Source link:** add the BLGF Statement of Receipts and Expenditures (SRE) link to the RA 11964 IRR citation.
4. **Local band counts on the share map:** show the band counts for the selected LGU's province or region (e.g. "Bulacan: 18 of 24 at the floor"), to show whether floor budgeting is a local or a national pattern.
5. **Exclude ₱0 years from the gap score's effort and from idle-funds benchmarks,** or show them separately, so reporting gaps do not lower an LGU's effort score.
6. **Extend hazard and exposure beyond NCR** with national NOAH layers, so risk and the gap score use the same need measure everywhere.
7. **Address the "To address after P5" list:**
   - CPI-deflated pesos
   - a better revenue projection
   - versioned processed data
   - decoupling the API from the pipeline
   - automated tests for the checks and `/advise`

Done from the earlier backlog: a disaster-fund share view with the 5% floor marked (now fixed bands with "at the floor" as the middle band).
