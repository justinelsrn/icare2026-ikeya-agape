/* The street basemap shared by the interactive map and the printed maps. */

import { setWorkerUrl } from "maplibre-gl";

// MapLibre finds its worker next to its own module file, which the bundler moves; point it at the emitted asset.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

// Free vector basemap, no key needed. Its own attribution (OpenFreeMap, OpenMapTiles, OSM) comes with the style.
export const BASEMAP_STYLE = "https://tiles.openfreemap.org/styles/positron";
