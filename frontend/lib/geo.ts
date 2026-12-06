import type { Feature, MultiPolygon, Polygon, Position } from "geojson";

/** [west, south, east, north] */
export type Bounds = [number, number, number, number];

/** Bounding box of a polygon feature (enough for fit-to-LGU; no dependency on turf). */
export function featureBounds(feature: Feature<Polygon | MultiPolygon>): Bounds {
  const rings: Position[][] =
    feature.geometry.type === "Polygon" ? feature.geometry.coordinates : feature.geometry.coordinates.flat();
  const bounds: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const ring of rings) {
    for (const [lng, lat] of ring) {
      bounds[0] = Math.min(bounds[0], lng);
      bounds[1] = Math.min(bounds[1], lat);
      bounds[2] = Math.max(bounds[2], lng);
      bounds[3] = Math.max(bounds[3], lat);
    }
  }
  return bounds;
}
