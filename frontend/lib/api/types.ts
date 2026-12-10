/** Response shapes mirrored from backend/app/schemas. Keep the two in sync when an endpoint changes. */

import type { FeatureCollection, MultiPolygon, Point, Polygon } from "geojson";
import type { Topology } from "topojson-specification";

/* ---------- common.py ---------- */

/** Rule-check outcome. `check` = split needs a look, `flag` = low use of the 70% fund, `info` = for review. */
/** The 5% check uses below / at_floor / above; the other checks use pass / check / flag / info. */
export type CheckStatus = "pass" | "below" | "at_floor" | "above" | "check" | "flag" | "info" | "no_data";

export interface Citation {
  code: string;
  text: string;
}

export interface Check {
  id: string;
  rule: string;
  status: CheckStatus;
  detail: string;
  next_step: string | null;
  citation: Citation | null;
}

export interface Source {
  name: string;
  url: string | null;
  license: string | null;
}

/* ---------- health.py ---------- */

export interface HealthResponse {
  status: string;
  version: string;
  environment: string;
  tables_loaded: string[];
}

/* ---------- lgu.py ---------- */

export interface LguSummary {
  psgc: string;
  name: string;
  province: string;
  region: string;
  lgu_type: string | null;
  peer_group: string | null;
}

/** 1–5, 5 = most concern; null = not assessed (hazard, exposure and risk cover the NCR pilot only). */
export type ScoreClassValue = number | null;

export interface ScoreClasses {
  risk: ScoreClassValue;
  hazard: ScoreClassValue;
  exposure: ScoreClassValue;
  vulnerability: ScoreClassValue;
}

export interface LguHeader extends LguSummary {
  income_class_2020: string | null;
  population_2020: number | null;
  is_ncr: boolean;
  classes: ScoreClasses;
  /** Class among Metro Manila LGUs; null elsewhere. */
  vulnerability_class_within_region: ScoreClassValue;
}

export interface FinanceYear {
  fiscal_year: number;
  ari: number | null;
  ldrrmf_approp: number | null;
  ldrrmf_spent: number | null;
  fund70_approp: number | null;
  fund70_spent: number | null;
  qrf_approp: number | null;
  qrf_spent: number | null;
  ldrrmf_share_ari_pct: number | null;
  qrf_share_pct: number | null;
  fund70_utilization_pct: number | null;
  qrf_utilization_pct: number | null;
  unspent: number | null;
  check_floor: string;
  check_qrf: string;
  flag_idle_funds: boolean;
  flag_floor_budgeting: boolean;
}

export type ComparisonLevel = "peer_group" | "province" | "region" | "national";

export interface PeerComparison {
  level: ComparisonLevel;
  area: string;
  fiscal_year: number;
  n_lgus: number;
  median_share_ari_pct: number | null;
  median_fund70_utilization_pct: number | null;
  median_qrf_utilization_pct: number | null;
  median_ldrrmf_approp: number | null;
  share_meeting_floor_pct: number | null;
  share_at_floor_pct: number | null;
  share_idle_funds_pct: number | null;
}

export interface MonitorResponse {
  lgu: LguSummary;
  latest_year: number;
  /** Year the checks describe; `checks` is empty when the LGU has no data that year. */
  year: number;
  history: FinanceYear[];
  checks: Check[];
  comparisons: PeerComparison[];
  notes: string[];
  sources: Source[];
}

export interface ScoreItem {
  key: string;
  label: string;
  value: number | null;
  unit: string | null;
  /** National quintile of the raw value (1 = lowest), where one exists. */
  score_1_to_5: number | null;
}

export interface ProjectYear {
  completion_year: number;
  n_projects: number;
  total_cost: number;
}

export interface EvaluateResponse {
  lgu: LguSummary;
  risk_assessed: boolean;
  risk_class: ScoreClassValue;
  hazard_class: ScoreClassValue;
  exposure_class: ScoreClassValue;
  vulnerability_class: ScoreClassValue;
  /** Class among Metro Manila LGUs; null elsewhere. */
  vulnerability_class_within_region: ScoreClassValue;
  sensitivity_class: ScoreClassValue;
  adaptive_capacity_class: ScoreClassValue;
  hazard: ScoreItem[];
  exposure: ScoreItem[];
  sensitivity: ScoreItem[];
  adaptive_capacity: ScoreItem[];
  projects_by_year: ProjectYear[];
  notes: string[];
  sources: Source[];
}

/* ---------- map.py ---------- */

export interface MetricInfo {
  key: string;
  label: string;
  unit: string | null;
  description: string;
  /** "ncr" metrics exist only for the 17 NCR LGUs (pilot). */
  coverage: "all" | "ncr";
  /** Selectable fiscal years; empty for metrics that do not change by year. */
  years: number[];
  sources: Source[];
  /** True when a LOW value is the concern (class 5 = lowest values), e.g. the disaster-fund share. */
  low_is_concern: boolean;
  /** Classes are fixed value bands (same every year), not yearly quintiles. */
  fixed_bands: boolean;
}

export interface MetricValue {
  psgc: string;
  value: number | null;
  score_class: ScoreClassValue;
}

export interface MapMetricResponse {
  metric: MetricInfo;
  year: number | null;
  /** LGUs per class "1".."5" plus "not_assessed", for the legend. */
  class_counts: Record<string, number>;
  /** Value range of each class "1".."5" (null = open-ended); empty for category metrics. */
  class_ranges: Record<string, { min: number | null; max: number | null }>;
  values: MetricValue[];
  /** PSGC -> class among Metro Manila LGUs, for metrics that have one (vulnerability); else empty. */
  regional_classes: Record<string, number>;
}

/** GET /map/boundaries: simplified municipal boundaries, one `adm3` object keyed by `psgc`. */
export type BoundariesTopology = Topology;

export interface BoundaryProperties {
  psgc: string;
  name: string;
  province: string;
  adm3_pcode: string;
}

/** GET /map/projects: located flood-control projects (no contractor names). */
export interface ProjectPointProperties {
  psgc: string;
  /** DPWH contract ID, e.g. 23A00266. */
  contract_id: string | null;
  type: string;
  /** DPWH's own type of work, e.g. "Construction of Revetment". */
  work: string | null;
  /** Program (infra) year. */
  year: number | null;
  cost: number | null;
  /** Actual completion date, YYYY-MM-DD. */
  completed: string | null;
}

export type ProjectPoints = FeatureCollection<Point, ProjectPointProperties>;

/* ---------- advise.py ---------- */

export type Hazard = "flood" | "landslide" | "storm_surge";
export type FitLabel = "fits_ldrrmf" | "needs_co_financing" | "national_scale";

export interface AdviseRequest {
  psgc: string;
  fiscal_year?: number;
  est_regular_revenue?: number | null;
  proposed_total?: number | null;
  proposed_qrf?: number | null;
  /** Omit to let the API pick the hazards the NOAH maps show. */
  hazards?: Hazard[] | null;
  trust_fund_balance?: number | null;
}

export interface AllocationLine {
  area: string;
  share_pct: number;
  amount: number;
}

export interface InterventionOption {
  intervention_type: string;
  hazards: string[];
  n_projects: number;
  cost_p25: number;
  cost_median: number;
  cost_p75: number;
  fit: FitLabel;
  fit_label: string;
  peer_projects_last_5y: number;
  /** This LGU's worst NOAH class among the hazards the option addresses (null = no map). */
  hazard_class: number | null;
  hazard_fact: string | null;
  /** Typical build time and on-time share; null until the pipeline builds intervention_timeliness. */
  timeliness: Timeliness | null;
}

/** How long completed DPWH contracts of a type took, in the LGU's region (or nationally when too few there). */
export interface Timeliness {
  scope: "region" | "national";
  area: string;
  n_projects: number;
  /** Start to original target date. */
  planned_days_median: number;
  actual_days_median: number;
  /** Finished no later than 7 days after the target date. */
  on_time_pct: number;
  /** Finished more than 30 days after the target date. */
  late_30_pct: number;
  period: string;
}

/** People living where a measure would apply: potential, not people reached. */
export interface BeneficiaryGroup {
  /** null = the whole LGU (non-structural measures). */
  hazard: Hazard | null;
  label: string;
  people: number;
  /** in_zone = residents in medium or high hazard zones; lgu_population = whole population (upper bound). */
  measure: "in_zone" | "lgu_population";
  older_people: number | null;
  under5: number | null;
  poor: number | null;
  basis: string;
}

export interface Beneficiaries {
  structural: BeneficiaryGroup[];
  non_structural: BeneficiaryGroup;
  caveat: string;
}

export interface NonStructuralOption {
  item: string;
  thematic_area: string;
  citation: Citation;
  /** Marked priority by a rule on this LGU's risk basis or vulnerability indicators; reason says which. */
  priority: boolean;
  reason: string | null;
}

/** One hazard's NOAH reading: class 1-5 from the share in medium or high zones (<10/10-20/20-35/35-50/>50%). */
export interface HazardReading {
  hazard: Hazard;
  hazard_class: number;
  medhigh_pct: number;
  /** people = residents in zones (Metro Manila flood); land = share of land area. */
  measure: "people" | "land";
  layer: string;
  fact: string;
}

/** What the hazard selection and the 70% split are based on (rule table A7). */
export interface RiskBasis {
  hazards: HazardReading[];
  hazards_suggested: Hazard[];
  hazards_used: Hazard[];
  hazards_source: "user" | "data" | "default";
  /** The reading that sets the split's row; null when no map covers the plan's hazards. */
  driver: HazardReading | null;
  /** National class. */
  vulnerability_class: number | null;
  /** Class among Metro Manila LGUs; null elsewhere. */
  vulnerability_class_within_region: number | null;
  /** Which of the two classes sets the split. */
  vulnerability_scope: "national" | "metro_manila";
  sensitivity_class: number | null;
  /** Higher = more capacity. */
  adaptive_capacity_class: number | null;
  risk_class: number | null;
  split_rule: string;
  split_reason: string;
}

/** The API returns 3–5 actions, each with its legal basis. */
export interface Action {
  text: string;
  citation: Citation;
}

export interface AdviseResponse {
  psgc: string;
  name: string;
  fiscal_year: number;
  est_regular_revenue: number;
  revenue_is_projection: boolean;
  floor_amount: number;
  proposed_total: number;
  checks: Check[];
  recommended_total: number;
  allocation: AllocationLine[];
  /** The rule table cell used, e.g. "Rule table A7: exposure class 4-5 x vulnerability 4-5". */
  allocation_template: string;
  risk_basis: RiskBasis;
  interventions: InterventionOption[];
  /** How intervention costs are priced, e.g. "2025 prices (PSA ...)" or "nominal pesos". */
  cost_price_basis: string;
  cost_price_source_url: string | null;
  non_structural: NonStructuralOption[];
  beneficiaries: Beneficiaries;
  actions: Action[];
  notes: string[];
}

/* ---------- impact_monitoring.py ---------- */

export type FloodZoneName = "none" | "low" | "medium" | "high";

/** Static print map of one LGU, in SVG units (Web Mercator, north up). */
export interface ImpactMap {
  width: number;
  height: number;
  metres_per_unit: number;
  /** West, south, east, north edges in degrees. */
  bounds: [number, number, number, number];
  /** SVG path data. */
  boundary: string;
  /** False where NOAH has no 100-year flood map, which is not the same as no hazard. */
  has_flood_map: boolean;
  /** Low to high; each level covers the ones above it, so draw them in order. */
  flood: Array<{ level: number; label: string; path: string }>;
  points: Array<{ x: number; y: number; type: string }>;
}

export interface ImpactProject {
  contract_id: string;
  type: string;
  program_year: number | null;
  cost: number | null;
  /** YYYY-MM-DD */
  completed: string;
  /** Typical on-time share for this type of work in `on_time_area`, not this contract's. */
  on_time_pct: number | null;
  on_time_area: string | null;
  /** False when the coordinates are missing or fall outside the LGU. */
  location_verified: boolean;
  /** Modeled 100-year flood zone at the point; null when unknown. */
  flood_zone: FloodZoneName | null;
}

/** All completed works in one modeled 100-year flood zone. */
export interface FloodZoneWorks {
  /** Null when the location is not verified or the flood map does not reach it. */
  zone: FloodZoneName | null;
  count: number;
  /** Total contract cost, pesos. */
  cost: number;
  types: Array<{ type: string; count: number }>;
}

/** GET /lgus/{psgc}/impact-monitoring */
export interface ImpactMonitoring {
  psgc: string;
  name: string;
  first_year: number;
  total_projects: number;
  unmapped_projects: number;
  /** The most recently completed works, newest first. */
  projects: ImpactProject[];
  /** Every work, highest flood zone first; null where the LGU has no flood map. */
  works_by_flood_zone: FloodZoneWorks[] | null;
  /** Metro Manila only. */
  flood_zone_residents: number | null;
  map: ImpactMap | null;
}

/** A completed work at a verified location. */
export interface MappedWork {
  contract_id: string;
  type: string;
  program_year: number | null;
  cost: number | null;
  /** YYYY-MM-DD */
  completed: string;
  flood_zone: FloodZoneName | null;
  longitude: number;
  latitude: number;
}

/** GET /lgus/{psgc}/flood-map: the interactive LGU map; Metro Manila only. */
export interface LguFloodMap {
  psgc: string;
  name: string;
  first_year: number;
  unmapped_projects: number;
  boundary: Polygon | MultiPolygon;
  /** 1 low, 2 medium, 3 high; levels do not overlap. */
  flood: { level: number; geometry: MultiPolygon }[];
  works: MappedWork[];
}

/** GET /policy: legal shares and DSS thresholds (backend app/core/policy.py). */
export interface Policy {
  ldrrmf_floor_pct: number;
  at_floor_band_pp: number;
  qrf_share_pct: number;
  qrf_tolerance_pp: number;
  idle_utilization_pct: number;
  trust_fund_reversion_years: number;
  citations: Citation[];
}
