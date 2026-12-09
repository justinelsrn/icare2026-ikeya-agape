/* A still image of the street basemap for a static map: drawn once off screen by MapLibre, then kept as a JPEG.
   Print-friendly (an image instead of a live map) and styled so street names stay readable on paper. */

import { Map as MapLibreMap, type StyleSpecification } from "maplibre-gl";

import { BASEMAP_STYLE } from "./basemap";
import type { Bounds } from "./geo";

export type StreetImageSpec = {
  bounds: Bounds;
  /** Width / height of the map the image goes under. */
  aspect: number;
  /** Longer side in pixels; small towns and cities get up to MAX_SIZE, see `imageSize`. */
  size: number;
};

const STREET_NAME_ZOOM = 14; // the basemap's tiles hold minor streets and their names from here
const MAX_SIZE = 3000;
const TIMEOUT_MS = 20_000;
const JPEG_QUALITY = 0.88;

const STREET_COLOR = "#b9b4a8";
const LABEL_COLOR = "#3a4450";

/** Label size as a share of the image's longer side: about 5 pt when the map fills a printed page's width. */
const LABEL_SHARE = { street: 0.0108, place: 0.0115, town: 0.016 };

/** Pixels on the longer side: `size`, or more where that lets the map reach the zoom that has street names. */
function imageSize({ bounds: [west, , east], aspect, size }: StreetImageSpec): number {
  const widthAtZoom = ((east - west) / 360) * 512 * 2 ** STREET_NAME_ZOOM;
  const needed = aspect >= 1 ? widthAtZoom : widthAtZoom / aspect;
  return needed <= MAX_SIZE ? Math.max(size, Math.ceil(needed)) : size;
}

/** Where labels compete for space, the layer drawn later wins: street names over barangays, towns over both. */
function labelRank(id: string): number {
  if (/town|city/.test(id)) return 2;
  return id.startsWith("highway-name") ? 1 : 0;
}

/** Basemap style for paper: stronger streets, street names first, no route shields, subdivisions or buildings. */
function printStyle(style: StyleSpecification, size: number): StyleSpecification {
  const layers = style.layers
    .filter((layer) => !/shield|building|poi|country|state|label_other/.test(layer.id))
    .map((layer) => {
      if (layer.type === "line" && /highway/.test(layer.id) && !/casing|path/.test(layer.id)) {
        return { ...layer, paint: { ...layer.paint, "line-color": STREET_COLOR } };
      }
      if (layer.type !== "symbol") return layer;
      const isStreet = layer.id.startsWith("highway-name");
      const share = isStreet ? LABEL_SHARE.street : /town|city/.test(layer.id) ? LABEL_SHARE.town : LABEL_SHARE.place;
      return {
        ...layer,
        ...(isStreet ? { minzoom: 10 } : {}),
        layout: {
          ...layer.layout,
          "text-size": size * share,
          ...(isStreet ? { "text-font": ["Noto Sans Bold"], "text-padding": 0, "text-max-angle": 60, "symbol-spacing": size / 5 } : {}),
        },
        paint: { ...layer.paint, "text-color": LABEL_COLOR, "text-halo-color": "#ffffff", "text-halo-width": size * 0.0012 },
      };
    })
    .sort((a, b) => labelRank(a.id) - labelRank(b.id));
  return { ...style, layers: layers as StyleSpecification["layers"] };
}

/** Resolves once every tile in view is drawn. */
function untilDrawn(map: MapLibreMap): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("The street map took too long to load.")), TIMEOUT_MS);
    let tileError: Error | null = null;
    map.on("error", (event) => (tileError = new Error(event.error.message))); // reported by tile; the map still goes idle
    map.once("idle", () => {
      clearTimeout(timer);
      if (tileError) reject(tileError);
      else resolve();
    });
  });
}

/** Draws the streets inside `bounds` and returns the image's object URL. Rejects when offline or without WebGL. */
export async function drawStreetImage(spec: StreetImageSpec): Promise<string> {
  const response = await fetch(BASEMAP_STYLE, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Street map style: HTTP ${response.status}`);
  const size = imageSize(spec);
  const style = printStyle(await response.json(), size);

  const [west, south, east, north] = spec.bounds;
  const container = document.createElement("div");
  const width = spec.aspect >= 1 ? size : size * spec.aspect;
  Object.assign(container.style, { position: "fixed", left: "-100000px", width: `${width}px`, height: `${width / spec.aspect}px` });
  document.body.append(container);
  let map: MapLibreMap | undefined;
  try {
    map = new MapLibreMap({
      container,
      style,
      bounds: [west, south, east, north],
      fitBoundsOptions: { padding: 0 },
      interactive: false,
      attributionControl: false, // credited in the map's caption
      fadeDuration: 0,
      pixelRatio: 1,
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    await untilDrawn(map);
    const canvas = map.getCanvas();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
    if (!blob) throw new Error("The street map could not be saved as an image.");
    return URL.createObjectURL(blob);
  } finally {
    map?.remove();
    container.remove();
  }
}
