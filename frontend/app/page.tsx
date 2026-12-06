import { ApiStatus } from "@/components/system/api-status";
import Link from "next/link";

import { Panel, SectionHeader } from "@/components/ui";

/** Placeholder home until the map screen lands in P3. */
export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-4 p-8">
      <Panel className="p-6">
        <SectionHeader
          title="[Project name]"
          description="LGU disaster budget decision support. The map and LGU panel arrive in the next build phase."
          action={<ApiStatus />}
        />
        <Link href="/design" className="text-sm text-accent underline decoration-dotted">
          Open the design system
        </Link>
      </Panel>
    </main>
  );
}
