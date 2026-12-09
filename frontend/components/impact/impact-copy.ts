/* Wording of the impact monitoring section, shared by the printed advisory and the plan panel. */

export const IMPACT_INTRO = [
  "This section lists completed national flood-control works in the LGU, so the LDRRMO can record what happened after each one.",
  "These works are funded by DPWH, not by the LDRRMF.",
  "A national test using DSWD DROMIC data found flood-control spending associated with a 14% drop in affected families, but the estimate is not significant (95% CI −34% to +11%).",
  "Per-project evidence collected here is what is needed to judge impact locally.",
].join(" ");

export const WORKS_HEADING = "National flood-control works in the LGU (DPWH)";

export const NO_MAP_NOTE =
  "The flood map is available for Metro Manila only for now, so works in this LGU are listed without a map or flood zones.";

export const STORAGE_NOTE = "What you enter stays in this browser only. Print or save the advisory as PDF to keep or share it.";

export const ON_TIME_NOTE =
  "On time is the typical share of this type of work finished by its target date in the region, or nationally where the region has too few contracts; it is not this project's record.";

export const MAP_SOURCES = "Sources: UP NOAH modeled 100-year flood hazard (ODbL 1.0); DPWH contracts via BetterGov.";

export const STREETS_CREDIT = "Streets: OpenFreeMap © OpenMapTiles, data © OpenStreetMap contributors.";

export function mapCaveat(unmapped: number): string {
  const left = unmapped
    ? `; ${unmapped.toLocaleString()} ${unmapped === 1 ? "project" : "projects"} with invalid coordinates ${unmapped === 1 ? "is" : "are"} not mapped`
    : "";
  return `Modeled 100-year flood, not observed flooding. Shows location only, not effect. Project locations are approximate${left}.`;
}
