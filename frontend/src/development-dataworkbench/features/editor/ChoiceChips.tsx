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
}: {
  legend: string;
  options: readonly ChipOption[];
  value: string | undefined;
  onChange: (id: string) => void;
  describedBy?: string;
  legendClassName?: string;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={describedBy}>
      <legend className={cn("mb-2 text-[0.8125rem] leading-4 font-semibold text-ink-muted", legendClassName)}>
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2">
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
                  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border bg-card px-4 text-sm text-ink transition-colors",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                  checked ? "border-chosen bg-chosen font-semibold text-white" : "border-line-strong hover:bg-tint-hover"
                )}
              >
                {option.label}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
