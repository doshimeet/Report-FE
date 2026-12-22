import { EconomyPicker } from "@/development-dataworkbench/features/editor/EconomyPicker";
import { MultiChips } from "@/development-dataworkbench/features/editor/MultiChips";
import { messages } from "@/development-dataworkbench/platform/messages";

const q = messages.request.guided.questions;

// Presentational (R-27). The few indicators that suit the request as chips, and the rest in a list with
// a search box (owner request 2026-12-15): the list can grow to a whole catalogue and the step stays
// short. An indicator chosen from the list is shown under it, with a button to remove it.
export function IndicatorChoices({
  legend,
  legendClassName,
  suggested,
  options,
  value,
  onChange,
  max,
}: {
  legend: string;
  legendClassName?: string;
  suggested: readonly string[];
  options: readonly string[];
  value: readonly string[];
  onChange: (names: string[]) => void;
  max?: number;
}) {
  return (
    <div className="flex flex-col gap-4">
      <MultiChips legend={legend} legendClassName={legendClassName} options={suggested} value={value} onChange={onChange} max={max} />
      <div className="flex flex-col gap-2">
        <label htmlFor="guided-more-indicators" className="text-sm text-ink-muted">
          {q.indicatorsMore}
        </label>
        <EconomyPicker
          id="guided-more-indicators"
          options={options}
          value={value}
          onChange={onChange}
          max={max}
          copy={q.indicatorPicker}
          listed={value.filter((name) => !suggested.includes(name))}
        />
      </div>
    </div>
  );
}
