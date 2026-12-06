import { Suspense } from "react";

import { MapExplorer } from "@/components/explorer/map-explorer";

/** Home: the LGU map. The explorer reads ?lgu=&metric=&year= from the URL, so it renders inside Suspense. */
export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-dvh w-full bg-bg" />}>
      <MapExplorer />
    </Suspense>
  );
}
