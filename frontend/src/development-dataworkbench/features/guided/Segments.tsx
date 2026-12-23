import type { ReactNode } from "react";
import { cn } from "cn";

/** One choice of a few short ones, side by side in one frame, over native radios (R-21). The chosen one is
 *  raised and bold, so it is not told by colour alone (R-20). */
export function Segments<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { id: T; label: string; /** Said after the label, not shown. */ spoken?: string; mark?: ReactNode }[];
  /** Null when none is chosen. */
  value: T | null;
  onChange: (id: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[0.8125rem] font-medium text-ink-muted">{legend}</legend>
      <div className="inline-flex max-w-full gap-0.5 rounded-lg border border-line bg-surface-2 p-0.5">
        {options.map((option) => {
          const checked = option.id === value;
          return (
            <label key={option.id} className="relative min-w-0 cursor-pointer">
              <input type="radio" name={name} id={`${name}-${option.id}`} checked={checked} onChange={() => onChange(option.id)} className="peer sr-only" />
              <span
                className={cn(
                  "flex h-8 items-center gap-2 rounded-md border px-3 text-[0.8125rem] transition-colors pointer-coarse:h-11",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring peer-focus-visible:outline-solid",
                  checked ? "border-line-strong/50 bg-card font-semibold text-ink-heading shadow-sm" : "border-transparent text-ink-muted hover:text-ink"
                )}
              >
                {option.mark}
                <span>{option.label}</span>
                {option.spoken ? <span className="sr-only">{option.spoken}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
