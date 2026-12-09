"use client";

import { useEffect, useState } from "react";

import type { StreetImageSpec } from "./street-image";

// One image per map and size, kept for the session.
const images = new Map<string, Promise<string | null>>();

/** Null when the streets cannot be drawn (offline, no WebGL); the next map to ask tries again. */
async function load(key: string, spec: StreetImageSpec): Promise<string | null> {
  try {
    const { drawStreetImage } = await import("./street-image"); // MapLibre is heavy: only when a map needs it
    const url = await drawStreetImage(spec);
    const image = new Image();
    image.src = url;
    await image.decode();
    return url;
  } catch (error) {
    console.warn("Street basemap not available:", error);
    images.delete(key);
    return null;
  }
}

/** The street basemap for a static map; null while it loads or when it is not available. */
export function useStreetImage(spec: StreetImageSpec): string | null {
  const key = JSON.stringify(spec);
  const [image, setImage] = useState<{ key: string; url: string | null } | null>(null);
  useEffect(() => {
    let current = true;
    const pending = images.get(key) ?? load(key, JSON.parse(key));
    images.set(key, pending);
    void pending.then((url) => current && setImage({ key, url }));
    return () => {
      current = false;
    };
  }, [key]);
  return image?.key === key ? image.url : null;
}

/** Resolves once every street image being drawn is on the page, or known not to be available. */
export async function streetImagesReady(): Promise<void> {
  await Promise.all(images.values());
  // Two frames: React commits the image, then the browser paints it.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}
