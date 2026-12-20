import { useId } from "react";
import { cn } from "cn";

export interface ChipOption {
  id: string;
  label: string;
}

// Single-select chips built on native radio inputs, so arrow keys, grouping and the checked state
// come from the browser (R-21). The legend names the group (R-22). A selected chip is
// filled navy with white bold text and no tick (owner requests 2026-12-10 and 2026-12-12): the fill
// and the weight change, not only the hue (R-20). PROPOSED values (R-35), as
// compact as the canvas dock's buttons (owner request 2026-12-20): 32px high with a 6px
// radius, and 44px high on a touch screen. Every choice is as wide as its words (owner request
// 2026-12-20).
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
  /** Chips with a radio circle, for the main questions of a step. */
  rows?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={describedBy}>
      <legend className={cn("mb-2 text-[0.8125rem] leading-4 font-semibold text-ink-muted", legendClassName)}>
        {legend}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const checked = option.id === value;
          return (
            <label key={option.id} className="relative inline-flex">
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
                  "inline-flex min-h-8 cursor-pointer items-center rounded-[6px] border bg-card text-[0.8125rem] text-ink transition-colors pointer-coarse:min-h-11",
                  rows ? "gap-2 ps-2.5 pe-3" : "gap-1.5 px-3",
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
                      "grid size-3.5 shrink-0 place-items-center rounded-full border-[1.5px]",
                      checked ? "border-white" : "border-line-strong/60"
                    )}
                  >
                    {checked ? <span className="size-1.5 rounded-full bg-white" /> : null}
                  </span>
                ) : null}
                {/* The bold copy takes up room unseen, so a choice keeps its width when it is selected. */}
                <span data-label={option.label} className="after:invisible after:block after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)]">
                  {option.label}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
