"use client";

import type { FormEvent, ReactNode } from "react";

import { Button, buttonClasses, Icon } from "@/components/ui";
import type { Hazard } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { HAZARD_OPTIONS, type AmountField, type DraftErrors, type PlanDraft } from "@/lib/plan";

const amountFormat = new Intl.NumberFormat("en-PH", { maximumFractionDigits: 0 });

type AmountFieldSpec = { field: AmountField; label: string; hint: string };

const AMOUNT_FIELDS: AmountFieldSpec[] = [
  { field: "revenue", label: "Estimated regular revenue", hint: "Prefilled with a projection from actual income." },
  { field: "total", label: "Proposed LDRRMF", hint: "Default: the 5% floor." },
  { field: "qrf", label: "Proposed QRF", hint: "Default: 30% of the proposed LDRRMF." },
  { field: "trustFund", label: "Unexpended trust-fund balance", hint: "Optional. LDRRMF carried from past years." },
];

const inputClass =
  "num h-10 w-full rounded-[var(--radius-sm)] border border-border-strong bg-surface-1 px-3 text-sm text-text placeholder:text-text-faint aria-[invalid=true]:border-below";

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-2xs font-semibold uppercase tracking-wider text-text-muted">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="text-2xs text-below">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className="text-2xs text-text-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * LDRRMF plan inputs. Amount fields left alone show their default (from the API's projection) and keep
 * following it; a field the user clears falls back to the default when it loses focus.
 */
export function PlanForm({
  draft,
  defaults,
  errors,
  pending,
  advisoryHref,
  suggestedHazards,
  onChange,
  onSubmit,
}: {
  draft: PlanDraft;
  defaults: Record<AmountField, number | null>;
  errors: DraftErrors;
  pending: boolean;
  /** Link to the printable advisory for the current inputs; null while the inputs are invalid. */
  advisoryHref: string | null;
  /** Hazards the NOAH maps show for this LGU (from the API); ticked while the user has not changed them. */
  suggestedHazards: Hazard[] | null;
  onChange: (draft: PlanDraft) => void;
  onSubmit: () => void;
}) {
  const setAmount = (field: AmountField, value: string | null) => onChange({ ...draft, amounts: { ...draft.amounts, [field]: value } });
  const followsMaps = draft.hazards == null;
  const ticked = draft.hazards ?? suggestedHazards ?? [];
  const toggleHazard = (hazard: Hazard, checked: boolean) =>
    onChange({ ...draft, hazards: checked ? [...ticked, hazard] : ticked.filter((h) => h !== hazard) });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field id="plan-fy" label="Fiscal year" error={errors.fiscalYear}>
          <input
            id="plan-fy"
            className={inputClass}
            inputMode="numeric"
            value={draft.fiscalYear}
            aria-invalid={Boolean(errors.fiscalYear)}
            aria-describedby={errors.fiscalYear ? "plan-fy-msg" : undefined}
            onChange={(e) => onChange({ ...draft, fiscalYear: e.target.value })}
          />
        </Field>
        {AMOUNT_FIELDS.map(({ field, label, hint }) => {
          const id = `plan-${field}`;
          const typed = draft.amounts[field];
          const fallback = defaults[field];
          return (
            <Field key={field} id={id} label={label} hint={hint} error={errors[field]}>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm text-text-faint" aria-hidden>
                  ₱
                </span>
                <input
                  id={id}
                  className={cn(inputClass, "pl-7")}
                  inputMode="decimal"
                  autoComplete="off"
                  value={typed ?? (fallback == null ? "" : amountFormat.format(fallback))}
                  placeholder={field === "trustFund" ? "None" : "Default"}
                  aria-invalid={Boolean(errors[field])}
                  aria-describedby={`${id}-msg`}
                  onChange={(e) => setAmount(field, e.target.value)}
                  onBlur={(e) => e.target.value.trim() === "" && setAmount(field, null)}
                />
              </div>
            </Field>
          );
        })}
      </div>

      <fieldset>
        <legend className="text-2xs font-semibold uppercase tracking-wider text-text-muted">Hazard focus</legend>
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-2">
          {HAZARD_OPTIONS.map(({ value, label }) => (
            <label key={value} className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                className="size-4 accent-[var(--accent)]"
                checked={ticked.includes(value)}
                onChange={(e) => toggleHazard(value, e.target.checked)}
              />
              {label}
            </label>
          ))}
        </div>
        {errors.hazards ? (
          <p className="mt-1 text-2xs text-below">{errors.hazards}</p>
        ) : followsMaps ? (
          <p className="mt-1 text-2xs text-text-faint">Ticked from the NOAH hazard maps for this LGU.</p>
        ) : (
          <p className="mt-1 text-2xs text-text-faint">
            Chosen by you.{" "}
            <button type="button" className="underline underline-offset-2" onClick={() => onChange({ ...draft, hazards: null })}>
              Use the hazard maps
            </button>
          </p>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" disabled={pending}>
          <Icon name="check" />
          {pending ? "Checking…" : "Check plan"}
        </Button>
        {advisoryHref ? (
          <a href={advisoryHref} target="_blank" rel="noopener" className={buttonClasses()}>
            <Icon name="doc" />
            Open advisory
          </a>
        ) : null}
      </div>
    </form>
  );
}
