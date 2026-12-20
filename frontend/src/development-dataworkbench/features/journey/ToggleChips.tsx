import { cn } from "cn";

import type { JourneyOption } from "@/development-dataworkbench/domain/journey";

// Multi-select chips on native checkboxes, so Space toggles and the checked state come from the
// browser (R-21); the legend names the group (R-22). A chosen chip turns navy with white bold text
// (owner request 2026-12-10: no tick); the fill and weight change, not only the hue (R-20). PROPOSED (R-35): the ChoiceChips look.
export function ToggleChips({
  legend,
  hint,
  options,
  value,
  onChange,
}: {
  legend: string;
  hint?: string;
  options: readonly JourneyOption[];
  value: readonly string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs font-semibold tracking-[0.08em] text-ink-muted uppercase">
        {legend}
      </legend>
      {hint ? (
        <p className="mb-2 text-sm text-ink-muted">{hint}</p>
      ) : (
        <div className="mb-2" />
      )}
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const checked = value.includes(option.id);
          return (
            <label key={option.id} className="relative inline-flex">
              <input
                type="checkbox"
                checked={checked}
                onChange={() =>
                  onChange(
                    checked
                      ? value.filter((id) => id !== option.id)
                      : [...value, option.id],
                  )
                }
                className="peer sr-only"
              />
              <span
                className={cn(
                  "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border px-3 text-[0.8125rem] pointer-coarse:min-h-11 transition-colors",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-focus-visible:outline-solid",
                  checked
                    ? "border-chosen bg-chosen font-semibold text-white"
                    : "border-line-strong bg-card text-ink hover:bg-tint",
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
