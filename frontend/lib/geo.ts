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

/**
 * Rough outline of the Philippine archipelago and its inner seas, used to keep basemap labels to the country.
 * Hand-drawn and deliberately coarse: it keeps Batanes, Palawan, Sulu and Tawi-Tawi in, and leaves Taiwan, Sabah
 * and the Indonesian Sangihe/Talaud islands out. Not a legal boundary; only for deciding which labels to draw.
 */
export const PHILIPPINES_LABEL_AREA: Polygon = {
  type: "Polygon",
  coordinates: [
    [
      [116.6, 8.3], // west of Balabac, Palawan
      [118.3, 11.2],
      [119.2, 13.6], // west of Mindoro and Lubang
      [119.3, 16.2],
      [119.8, 18.8], // northwest Luzon
      [121.2, 21.5], // between Batanes and Taiwan
      [122.6, 21.5],
      [122.9, 18.6],
      [124.8, 14.5], // off Catanduanes
      [126.6, 12.6],
      [127.1, 9.5], // off Siargao
      [126.9, 6.6], // east of Davao Oriental, Miangas left out
      [125.8, 5.25],
      [125.0, 5.0], // south of Sarangani islands
      [120.5, 4.5],
      [119.2, 4.4], // south of Sibutu, Tawi-Tawi
      [118.9, 4.9],
      [118.6, 6.0], // Sabah's east coast left out
      [117.1, 7.5], // between Balabac and Banggi
      [116.6, 8.3],
    ],
  ],
};
