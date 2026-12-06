import type { ReactNode } from "react";
import { Icon } from "@/components/ui";

/** Titled block inside the LGU panel (smaller than SectionHeader, which is sized for pages). */
export function PanelSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">{title}</h3>
      {description ? <p className="mt-0.5 text-xs text-text-faint">{description}</p> : null}
      <div className="mt-2">{children}</div>
    </section>
  );
}

/** Caveats from the API (advisory status, income base, pilot coverage). */
export function PanelNotes({ notes }: { notes: string[] }) {
  if (!notes.length) return null;
  return (
    <ul className="space-y-1.5 rounded-[var(--radius-md)] bg-surface-2 p-3">
      {notes.map((note) => (
        <li key={note} className="flex gap-1.5 text-2xs leading-relaxed text-text-muted">
          <Icon name="info" className="mt-px h-3.5 w-3.5" />
          {note}
        </li>
      ))}
    </ul>
  );
}
