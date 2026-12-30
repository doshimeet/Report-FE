import { ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";

// The parts of the Properties sidebar's look (owner request 2026-12-20, from a reference): sections with
// a heading, a label on the left and its control on the right, grey filled fields and segmented choices
// with a white pill on a grey track. Fields and text areas inside the sidebar take the grey fill from
// globals.css ([data-properties]).

export const PROP_FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A grey filled field: inputs and selects. */
export const PROP_FIELD = cn(
  "h-9 w-full min-w-0 rounded-[10px] border border-transparent bg-surface-2 px-3 text-sm text-ink",
  "hover:border-line disabled:opacity-50 pointer-coarse:h-11",
  PROP_FOCUS
);

/** A group of settings under a heading, with a line above it from the second one on. */
export function PropSection({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("grid gap-3 border-t border-line px-4 py-4 first:border-t-0", className)}>
      {title ? <h3 className="text-[0.9375rem] font-semibold text-ink-heading">{title}</h3> : null}
      {children}
    </section>
  );
}

/** A label on the left, a third of the width, and its control on the right. */
export function PropRow({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)] items-center gap-3">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-sm text-ink-muted">
          {label}
        </label>
      ) : (
        <span className="text-sm text-ink-muted">{label}</span>
      )}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Choices on a grey track; the chosen one is a white pill. Buttons with aria-pressed. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-0.5 rounded-[10px] bg-surface-2 p-0.5"
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "nodrag min-h-8 min-w-0 flex-auto truncate rounded-button px-2 text-sm transition-colors disabled:opacity-50 pointer-coarse:min-h-11",
              on ? "bg-card font-semibold text-ink-heading shadow-sm ring-1 ring-line" : "text-ink-muted hover:text-ink",
              PROP_FOCUS
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** The type of what is selected, as a card with its icon; a select when it can be changed. */
export function TypeCard<T extends string>({
  id,
  icon: Icon,
  value,
  label,
  options,
  onChange,
  disabled,
  describedBy,
}: {
  id: string;
  icon?: LucideIcon;
  value: T;
  label: string;
  options?: readonly { value: T; label: string }[];
  onChange?: (value: T) => void;
  disabled?: boolean;
  describedBy?: string;
}) {
  const changeable = options && options.length > 1 && onChange;
  return (
    <div className="relative flex min-h-14 items-center gap-3 rounded-xl border border-line bg-card px-2.5 py-2 shadow-xs has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-ring">
      {Icon ? (
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg border border-sky-line bg-tint text-primary">
          <Icon className="size-4" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate text-base font-medium text-ink-heading">{label}</span>
      {changeable ? (
        <>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-muted" />
          {/* The native select lies over the card, so the keyboard and screen readers get a real one. */}
          <select
            id={id}
            value={value}
            disabled={disabled}
            aria-describedby={describedBy}
            onChange={(event) => {
              const next = options.find((option) => option.value === event.target.value);
              if (next) onChange(next.value);
            }}
            className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </>
      ) : null}
    </div>
  );
}
