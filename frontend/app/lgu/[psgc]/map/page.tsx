import type { Metadata } from "next";
import { Suspense } from "react";

import { FloodMapView } from "@/components/flood-map/flood-map-view";

export const metadata: Metadata = {
  title: "LGU flood map",
  description: "Modeled 100-year flood zones and completed flood-control works in one LGU.",
};

async function FloodMapRoute({ params }: PageProps<"/lgu/[psgc]/map">) {
  const { psgc } = await params;
  return <FloodMapView psgc={psgc} />;
}

/** Interactive map of one LGU; Metro Manila only. */
export default function LguMapPage(props: PageProps<"/lgu/[psgc]/map">) {
  return (
    <Suspense fallback={<div className="h-dvh w-full bg-bg" />}>
      <FloodMapRoute {...props} />
    </Suspense>
  );
}
