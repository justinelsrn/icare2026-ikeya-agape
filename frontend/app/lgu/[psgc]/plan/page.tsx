import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";

import { AdvisoryReport } from "@/components/advisory/advisory-report";
import { planInputsFromSearchParams } from "@/lib/plan";

export const metadata: Metadata = {
  title: "LDRRMF plan advisory · [Project name]",
  description: "Printable LDRRMF plan advisory with legal citations.",
};

const generatedDate = new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone: "Asia/Manila" });

/** Reads the plan from the URL (?fy=&rev=&total=&qrf=&tf=&hz=) at request time, so a saved link reopens the same advisory. */
async function AdvisoryRoute({ params, searchParams }: PageProps<"/lgu/[psgc]/plan">) {
  const [{ psgc }, query] = await Promise.all([params, searchParams]);
  await io(); // the generated date is per request, not part of the static shell
  return (
    <AdvisoryReport psgc={psgc} inputs={planInputsFromSearchParams(query)} generatedOn={generatedDate.format(new Date())} />
  );
}

/** Printable advisory: paper theme, fits one A4 or Letter page. */
export default function PlanAdvisoryPage(props: PageProps<"/lgu/[psgc]/plan">) {
  return (
    <div className="theme-paper min-h-dvh bg-bg text-text print:min-h-0">
      <Suspense fallback={<p className="p-8 text-sm text-text-muted">Loading advisory…</p>}>
        <AdvisoryRoute {...props} />
      </Suspense>
    </div>
  );
}
