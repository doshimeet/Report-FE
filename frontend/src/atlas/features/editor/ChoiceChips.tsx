import { useId } from "react";
import { Check } from "lucide-react";
import { cn } from "cn";

export interface ChipOption {
  id: string;
  label: string;
}

// Single-select chips built on native radio inputs, so arrow keys, grouping and the checked state
// come from the browser (R-21). The legend names the group (R-22). A selected chip carries a check
// mark and a heavier border, never colour alone (R-20). PROPOSED values (R-35): pill radius from
// design.md, 44px minimum height for touch, a 2px border drawn as border plus an inset ring so the
// chip does not change size when selected.
export function ChoiceChips({
  legend,
  options,
  value,
  onChange,
  describedBy,
  legendClassName,
  filled = false,
}: {
  legend: string;
  options: readonly ChipOption[];
  value: string | undefined;
  onChange: (id: string) => void;
  describedBy?: string;
  legendClassName?: string;
  /** The journey's look (owner request 2026-12-10): no tick, the chosen chip turns navy with white
   *  bold text. The fill and weight change, not only the hue (R-20). */
  filled?: boolean;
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
                  checked && filled && "border-navy bg-navy font-semibold text-white",
                  checked &&
                    !filled &&
                    "border-ink-heading bg-tint font-semibold text-ink-heading shadow-[inset_0_0_0_1px_var(--ink-heading)]",
                  !checked && "border-line-strong",
                  !checked && (filled ? "hover:bg-tint" : "hover:bg-tint-hover")
                )}
              >
                {checked && !filled ? <Check aria-hidden className="size-4 shrink-0" /> : null}
                {option.label}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
