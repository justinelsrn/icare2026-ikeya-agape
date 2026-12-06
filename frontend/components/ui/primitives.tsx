import type { ReactNode, ButtonHTMLAttributes } from "react";
import {
  SCALE_COLORS,
  SCALE_LABELS,
  SCALE_TEXT,
  STATUS_LABELS,
  toScaleClass,
  type Status,
} from "@/lib/design/tokens";
import { SOLAR_ICONS, type IconName } from "@/lib/design/icons";

import { cn } from "@/lib/utils";

// Re-exported so existing imports from "./primitives" keep working.
export { cn };

/* ---------- Icons: Solar linear set (CC BY 4.0, 480 Design), see lib/design/icons.ts ---------- */
export type { IconName };

export function Icon({
  name,
  className,
  title,
  size = 16,
}: {
  name: IconName;
  className?: string;
  title?: string;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title ? <title>{title}</title> : null}
      {/* Static, build-time SVG markup from the icon package; no user input reaches this. */}
      <g dangerouslySetInnerHTML={{ __html: SOLAR_ICONS[name] }} />
    </svg>
  );
}

/* ---------- Layout ---------- */
/** Solid panel by default; `glass` only for surfaces that float over the map (see DESIGN_SYSTEM.md). */
export function Panel({
  children,
  className,
  variant = "solid",
}: {
  children: ReactNode;
  className?: string;
  variant?: "solid" | "glass";
}) {
  return (
    <section
      className={cn(
        "rounded-[var(--radius-xl)]",
        variant === "glass" ? "glass" : "border border-border bg-surface-1 shadow-[var(--shadow-panel)]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[var(--radius-lg)] border border-border bg-surface-2 p-4", className)}>
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-start justify-between gap-4">
      <div>
        <h3 className="text-lg font-semibold text-text">{title}</h3>
        {description ? <p className="mt-1 text-sm text-text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* ---------- Buttons ---------- */
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
};

/** Button look, shared with links that should read as buttons (e.g. "Open advisory"). */
export function buttonClasses({ variant = "secondary", size = "md" }: Pick<ButtonProps, "variant" | "size"> = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-[var(--duration-fast)] disabled:cursor-not-allowed disabled:opacity-50",
    size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm",
    variant === "primary" && "bg-accent text-text-inverse hover:bg-accent-hover",
    variant === "secondary" && "border border-border-strong bg-surface-2 text-text hover:bg-surface-3",
    variant === "ghost" && "text-text-muted hover:bg-surface-3 hover:text-text",
  );
}

export function Button({ variant = "secondary", size = "md", className, ...rest }: ButtonProps) {
  return <button className={cn(buttonClasses({ variant, size }), className)} {...rest} />;
}

export function IconButton({
  icon,
  label,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "grid h-10 w-10 place-items-center rounded-full border border-border bg-surface-1 text-text-muted shadow-[var(--shadow-float)] hover:bg-surface-3 hover:text-text",
        className,
      )}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}

/* ---------- Badges ---------- */
/** Filled badge for 1–5 classes (risk, hazard, exposure, vulnerability). `text` replaces "4 · High" where a class has its own meaning. */
export function ScoreBadge({ label, value, text: customText }: { label: string; value: number | null; text?: string }) {
  const c = toScaleClass(value);
  const text = c === "na" ? "Not assessed" : (customText ?? `${c} · ${SCALE_LABELS[c]}`);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{ background: SCALE_COLORS[c], color: SCALE_TEXT[c], boxShadow: "inset 0 0 0 1px var(--scale-outline)" }}
    >
      <span className="opacity-80">{label}</span>
      <span className="num">{text}</span>
    </span>
  );
}

const STATUS_ICON: Record<Status, IconName> = { pass: "check", near: "alert", below: "x", info: "info" };
const STATUS_CLASS: Record<Status, string> = {
  pass: "border-pass text-pass",
  near: "border-near text-near",
  below: "border-below text-below",
  info: "border-info text-info",
};

/** Outlined pill for rule checks. Never filled, so it reads differently from the 1–5 scale. */
export function StatusPill({ status, children }: { status: Status; children?: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold",
        STATUS_CLASS[status],
      )}
    >
      <Icon name={STATUS_ICON[status]} className="h-3.5 w-3.5" />
      {children ?? STATUS_LABELS[status]}
    </span>
  );
}

/* ---------- Supporting text ---------- */
export function SourceCaption({ sources }: { sources: Array<{ label: string; license?: string; href?: string }> }) {
  return (
    <p className="mt-2 text-2xs leading-relaxed text-text-faint">
      Source:{" "}
      {sources.map((s, i) => (
        <span key={s.label}>
          {s.href ? (
            <a href={s.href} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-text-muted">
              {s.label}
            </a>
          ) : (
            s.label
          )}
          {s.license ? ` (${s.license})` : ""}
          {i < sources.length - 1 ? "; " : ""}
        </span>
      ))}
    </p>
  );
}

export function ExploratoryNote() {
  return (
    <p className="mt-2 flex gap-1.5 text-2xs text-text-faint">
      <Icon name="info" className="h-3.5 w-3.5" />
      Exploratory indicator for planning. It compares public data across LGUs and is not a finding against any office or person.
    </p>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-dashed border-border-strong p-6 text-center">
      <p className="text-sm font-semibold text-text">{title}</p>
      {body ? <p className="mt-1 text-sm text-text-muted">{body}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-[var(--radius-sm)] bg-surface-3", className)} aria-hidden />;
}
