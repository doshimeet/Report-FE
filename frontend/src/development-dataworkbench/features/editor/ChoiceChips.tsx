import { useId } from "react";
import { cn } from "cn";

export interface ChipOption {
  id: string;
  label: string;
}

// Single-select chips built on native radio inputs, so arrow keys, grouping and the checked state
// come from the browser (R-21). The legend names the group (R-22). A selected chip is
// filled navy with white bold text and no tick (owner requests 2026-12-10 and 2026-12-12): the fill
// and the weight change, not only the hue (R-20). PROPOSED values (R-35): pill radius from
// design.md, 44px minimum height for touch.
export function ChoiceChips({
  legend,
  options,
  value,
  onChange,
  describedBy,
  legendClassName,
  rows = false,
}: {
  legend: string;
  options: readonly ChipOption[];
  value: string | undefined;
  onChange: (id: string) => void;
  describedBy?: string;
  legendClassName?: string;
  /** Wide rows with a radio circle, for the main questions of a step, in place of pills. */
  rows?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={describedBy}>
      <legend className={cn("mb-2 text-[0.8125rem] leading-4 font-semibold text-ink-muted", legendClassName)}>
        {legend}
      </legend>
      <div className={rows ? "grid gap-2.5 sm:grid-cols-2" : "flex flex-wrap gap-2"}>
        {options.map((option) => {
          const checked = option.id === value;
          return (
            <label key={option.id} className={cn("relative", rows ? "flex" : "inline-flex")}>
              <input
                type="radio"
                name={name}
                value={option.id}
                checked={checked}
                onChange={() => onChange(option.id)}
                className="peer sr-only"
              />
              <span
                className={cn(
                  "cursor-pointer items-center border bg-card text-ink transition-colors",
                  rows ? "flex min-h-13 w-full gap-3 rounded-xl px-4 text-base" : "inline-flex min-h-11 gap-1.5 rounded-full px-4 text-sm",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                  checked
                    ? "border-chosen bg-chosen font-semibold text-white"
                    : cn("hover:bg-tint-hover", rows ? "border-line hover:border-line-strong" : "border-line-strong")
                )}
              >
                {rows ? (
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-full border-2",
                      checked ? "border-white" : "border-line-strong/60"
                    )}
                  >
                    {checked ? <span className="size-2 rounded-full bg-white" /> : null}
                  </span>
                ) : null}
                {option.label}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
