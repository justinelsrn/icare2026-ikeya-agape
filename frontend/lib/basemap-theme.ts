/* The street basemap in the app's light palette, shared by the interactive maps. */

import type { FilterSpecification, Map as MapLibreMap } from "maplibre-gl";

import { PHILIPPINES_LABEL_AREA } from "./geo";

export const BOUNDARY_ATTRIBUTION =
  'Boundaries: <a href="https://data.humdata.org/dataset/cod-ab-phl" target="_blank" rel="noreferrer">OCHA / HDX COD-AB</a> (CC BY)';

/** Seas that border the Philippines; their labels sit outside the outline but are kept. */
const KEPT_SEA_LABELS = ["Philippine Sea", "Celebes Sea"];

/**
 * Hides basemap labels (places, seas, roads) outside the Philippines by adding a `within` test to every symbol
 * layer's filter. Our own layers are added later and stay untouched. The basemap's filters are all expressions,
 * so they can be combined with `all`; a legacy-syntax filter would make MapLibre reject the combined one.
 * The Philippine Sea and Celebes Sea labels sit outside the outline but are kept, matched by English name.
 */
export function restrictBasemapLabelsToPhilippines(map: MapLibreMap) {
  const keepLabel = [
    "any",
    ["within", PHILIPPINES_LABEL_AREA],
    ["match", ["get", "name_en"], KEPT_SEA_LABELS, true, false],
  ] as FilterSpecification;
  for (const layer of map.getStyle().layers) {
    if (layer.type !== "symbol") continue;
    map.setFilter(layer.id, layer.filter ? (["all", layer.filter, keepLabel] as FilterSpecification) : keepLabel);
  }
}

/**
 * Basemap colours in the design system's light palette (app/globals.css). Land is left transparent so the
 * Cream canvas behind the map (.map-canvas) shows through; fills are translucent
 * tints over it. Hex/rgba because MapLibre can't read CSS variables.
 */
const BASEMAP_COLORS = {
  water: "rgba(44, 59, 77, 0.12)", // Slate tint: the sea reads a shade deeper than land
  green: "rgba(201, 193, 177, 0.25)", // parks and woods, a Sand tint
  landuse: "rgba(255, 255, 255, 0.18)",
  building: "rgba(201, 193, 177, 0.35)",
  road: "rgba(255, 253, 249, 0.85)",
  roadCasing: "#ddd5c6", // --border
  boundary: "#c9c1b1", // --border-strong (Sand)
  label: "#5a6470", // --text-faint
  waterLabel: "#2c3b4d", // --text-muted (Slate)
  labelHalo: "rgba(238, 233, 223, 0.9)", // --bg (Cream)
} as const;

/** Colour for a basemap fill/line layer, chosen from its id; undefined leaves the layer as styled. */
function basemapColorFor(id: string, type: "fill" | "line"): string | undefined {
  if (/water|ocean|sea|river/.test(id)) return BASEMAP_COLORS.water;
  if (type === "fill") {
    if (/park|wood|forest|grass|landcover/.test(id)) return BASEMAP_COLORS.green;
    if (/building/.test(id)) return BASEMAP_COLORS.building;
    return BASEMAP_COLORS.landuse;
  }
  if (/boundary|admin/.test(id)) return BASEMAP_COLORS.boundary;
  if (/casing/.test(id)) return BASEMAP_COLORS.roadCasing;
  if (/highway|road|tunnel|bridge|street|path|rail/.test(id)) return BASEMAP_COLORS.road;
  return undefined;
}

/**
 * Recolours the Positron basemap to the app palette and clears its land colour. Layers are matched by id
 * pattern rather than a fixed list, so a renamed layer in a later style version is left as is instead of breaking.
 */
export function applyBasemapPalette(map: MapLibreMap) {
  for (const layer of map.getStyle().layers) {
    if (layer.type === "background") {
      map.setPaintProperty(layer.id, "background-opacity", 0);
    } else if (layer.type === "fill" || layer.type === "line") {
      const color = basemapColorFor(layer.id, layer.type);
      if (color) map.setPaintProperty(layer.id, `${layer.type}-color`, color);
    } else if (layer.type === "symbol") {
      const isWater = /water|ocean|sea/.test(layer.id);
      map.setPaintProperty(layer.id, "text-color", isWater ? BASEMAP_COLORS.waterLabel : BASEMAP_COLORS.label);
      map.setPaintProperty(layer.id, "text-halo-color", BASEMAP_COLORS.labelHalo);
    }
  }
}
