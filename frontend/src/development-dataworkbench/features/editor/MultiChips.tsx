import { cn } from "cn";

// Presentational (R-27). Several answers chosen from chips: native checkboxes (R-21), and a chosen
// chip is filled navy with white bold text and no tick (owner request 2026-12-12). The single-choice
// version is ChoiceChips; the look is the same.
export function MultiChips({
  legend,
  legendClassName,
  options,
  value,
  onChange,
  max,
}: {
  legend: string;
  legendClassName?: string;
  options: readonly string[];
  value: readonly string[];
  onChange: (next: string[]) => void;
  /** The most that can be chosen. The others cannot be ticked once it is reached. */
  max?: number;
}) {
  const full = max !== undefined && value.length >= max;
  return (
    <fieldset className="min-w-0">
      <legend className={cn("mb-2 text-[0.8125rem] leading-4 font-semibold text-ink-muted", legendClassName)}>
        {legend}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const checked = value.includes(option);
          return (
            <label key={option} className="relative inline-flex">
              <input
                type="checkbox"
                checked={checked}
                disabled={full && !checked}
                onChange={() => onChange(checked ? value.filter((v) => v !== option) : [...value, option])}
                className="peer sr-only"
              />
              <span
                className={cn(
                  "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border bg-card px-3 text-[0.8125rem] pointer-coarse:min-h-11 text-ink transition-colors",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                  checked
                    ? "border-chosen bg-chosen font-semibold text-white"
                    : full
                      ? "cursor-not-allowed border-line text-ink-muted"
                      : "border-input hover:bg-tint-hover"
                )}
              >
                {option}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
