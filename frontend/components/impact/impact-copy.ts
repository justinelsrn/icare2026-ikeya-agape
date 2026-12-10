/* Wording of the previous flood-control works section, shared by the printed advisory and the plan panel. */

export const IMPACT_TITLE = "Previous flood-control works";

export const IMPACT_INTRO = [
  "This section covers completed national flood-control works in the LGU, set against the modeled 100-year flood where that map is available.",
  "These works are funded by DPWH, not by the LDRRMF.",
  "A national test using DSWD DROMIC data found flood-control spending associated with a 14% drop in affected families, but the estimate is not significant (95% CI −34% to +11%).",
  "Nothing here measures the effect of an individual work; that needs its own assessment.",
].join(" ");

export const WORKS_HEADING = "National flood-control works in the LGU (DPWH)";

export const NO_MAP_NOTE =
  "The flood map is available for Metro Manila only for now, so works in this LGU are listed without a map or flood zones.";

/** What each flood level means, from the NOAH metadata (hazard/Flood/metadata_flood.txt). */
export const FLOOD_LEVEL_MEANING: Record<number, string> = {
  1: "up to 0.5 m deep (knee-deep or less)",
  2: "over 0.5 to 1.5 m deep (knee to neck)",
  3: "over 1.5 m deep (above the neck)",
};

export const FLOOD_LEVEL_NOTE =
  "A 100-year flood has a 1% chance of happening in any year. Shallow but fast-flowing water can be rated a level higher.";

export const CHART_NOTE =
  "Each bar counts the works whose location falls in that level of the modeled 100-year flood, with their total contract cost. It shows where works were built, not whether they reduced flooding.";

export const UNKNOWN_ZONE_NOTE = "Unknown means the location is unverified or the flood map does not reach it.";

export const CHART_SOURCES = "Sources: DPWH contracts via BetterGov; UP NOAH modeled 100-year flood hazard (ODbL 1.0).";

export const LATEST_WORKS_HEADING = "Latest completed works";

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
