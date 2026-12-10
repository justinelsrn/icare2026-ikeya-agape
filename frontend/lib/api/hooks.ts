"use client";

/* SWR hooks over `api`: one cache entry per endpoint + arguments, deduplicated across components,
   so the panel header, the map tooltip and the sheet can all ask for the same LGU without refetching.
   A `null` key skips the request (e.g. no LGU selected). */

import useSWR, { type SWRConfiguration } from "swr";
import useSWRImmutable from "swr/immutable";
import { feature } from "topojson-client";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";

import { fetchPlanAdvice, planInputsToSearchParams, type PlanInputs } from "@/lib/plan";
import { api } from "./client";
import type { BoundaryProperties } from "./types";

export type BoundaryCollection = FeatureCollection<Polygon | MultiPolygon, BoundaryProperties>;

// Data is rebuilt by the pipeline, not live: no refetch on focus.
const STATIC: SWRConfiguration = { revalidateOnFocus: false };
// Keep showing the previous result while the next one loads (map colours, search list) instead of flashing empty.
const SMOOTH: SWRConfiguration = { ...STATIC, keepPreviousData: true };

/** Municipal boundaries as GeoJSON (converted once from the ~2.5 MB TopoJSON and cached for the session). */
export function useBoundaries() {
  return useSWRImmutable("map/boundaries", async (): Promise<BoundaryCollection> => {
    const topology = await api.boundaries();
    const [objectName] = Object.keys(topology.objects);
    return feature(topology, topology.objects[objectName]) as BoundaryCollection;
  });
}

/** Flood-control project points (~2 MB, gzipped by the API); fetched only once the layer is first turned on. */
export function useProjectPoints(enabled: boolean) {
  return useSWRImmutable(enabled ? "map/projects" : null, () => api.projectPoints());
}

export function useMapMetrics() {
  return useSWRImmutable("map/metrics", () => api.mapMetrics());
}

/** Values for one metric; `year` only for yearly metrics (null = the API's default). */
export function useMapMetric(metric: string | null, year: number | null) {
  return useSWR(metric ? ["map/metric", metric, year] : null, () => api.mapMetric(metric!, year), SMOOTH);
}

export function useLguSearch(query: string, limit = 10) {
  const q = query.trim();
  return useSWR(q.length >= 2 ? ["lgus/search", q, limit] : null, () => api.searchLgus({ q, limit }), SMOOTH);
}

export function useLgu(psgc: string | null) {
  return useSWR(psgc ? ["lgu", psgc] : null, () => api.lgu(psgc!), STATIC);
}

/** Finance history plus cards and checks for `year` (null = the latest year with data). */
export function useMonitor(psgc: string | null, year: number | null = null) {
  return useSWR(psgc ? ["lgu/monitor", psgc, year] : null, () => api.monitor(psgc!, year), SMOOTH);
}

export function useEvaluate(psgc: string | null) {
  return useSWR(psgc ? ["lgu/evaluate", psgc] : null, () => api.evaluate(psgc!), STATIC);
}

/** Completed DPWH flood-control works and the LGU's flood map, for the previous flood-control works section. */
export function useImpactMonitoring(psgc: string | null) {
  return useSWR(psgc ? ["lgu/impact-monitoring", psgc] : null, () => api.impactMonitoring(psgc!), STATIC);
}

/** Flood zones and located works for the interactive LGU map (Metro Manila only). */
export function useFloodMap(psgc: string) {
  return useSWR(["lgu/flood-map", psgc], () => api.floodMap(psgc), { ...STATIC, shouldRetryOnError: false });
}

/** Legal shares and thresholds (5% floor, 30% QRF, ...), fetched once per session. */
export function usePolicy() {
  return useSWRImmutable("policy", () => api.policy());
}

/** The API's revenue projection for a fiscal year (the plan form's default revenue); null year skips the request. */
export function useRevenueProjection(psgc: string | null, fiscalYear: number | null) {
  return useSWR(
    psgc && fiscalYear ? ["advise/projection", psgc, fiscalYear] : null,
    async () => (await api.advise({ psgc: psgc!, fiscal_year: fiscalYear! })).est_regular_revenue,
    { ...STATIC, shouldRetryOnError: false },
  );
}

/** POST /advise for a plan. Keyed by the inputs, so the same plan is not re-sent; the last result stays while the next loads. */
export function useAdvice(psgc: string | null, inputs: PlanInputs) {
  // Waits for /policy: the default QRF sent with the plan is the policy's share of the total.
  const policy = usePolicy().data;
  const key = psgc && policy ? ["advise", psgc, planInputsToSearchParams(inputs).toString()] : null;
  return useSWR(key, () => fetchPlanAdvice(psgc!, inputs, policy!), {
    ...SMOOTH,
    shouldRetryOnError: false, // 404 / 422 are answers, not outages
  });
}
