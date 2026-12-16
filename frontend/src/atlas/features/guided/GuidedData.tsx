import { X } from "lucide-react";
import { useCallback } from "react";

import { messages } from "@/atlas/platform/messages";
import {
  findGuidedEconomies, findGuidedIndicators, getGuidedIndicatorMetadata,
  type GuidedEconomy, type GuidedIndicator,
} from "@/atlas/services/guided";
import { Input } from "@/components/ui/input";

import { GuidedPicker } from "./GuidedPicker";
import { guidedSeriesKey, type GuidedIntakeFlow } from "./use-guided-intake";
import styles from "./guided-picker.module.css";

const m = messages.guidedIntake;
const inputStyle = "h-11 text-base";

function Remove({ name, onRemove }: { name: string; onRemove: () => void }) {
  return (
    <button type="button" className={styles.remove} aria-label={m.remove(name)} onClick={onRemove}>
      <X size={15} aria-hidden="true" />
    </button>
  );
}

const economyOption = ({ code, name }: GuidedEconomy) => ({ key: code, name });
const indicatorOption = (indicator: GuidedIndicator) => ({ ...indicator, key: guidedSeriesKey(indicator) });

export function GuidedData({ flow }: { flow: GuidedIntakeFlow }) {
  const { economies } = flow;
  const searchIndicators = useCallback((query: string, signal: AbortSignal) => (
    findGuidedIndicators(query, economies.map(({ code }) => code), signal)
  ), [economies]);

  return (
    <>
      {flow.discoveryIssue ? <p role="status" className="text-sm text-ink-muted">{m.guidanceUnavailable}</p> : null}
      <fieldset className={styles.field}>
        <legend>{m.economies}</legend>
        <div className={styles.economies}>
          {economies.length > 0 && (
            <ul className={styles.chips} aria-label={m.selectedEconomies}>
              {economies.map(({ code, name }) => (
                <li key={code} className={styles.chip}>
                  <span>{name}</span>
                  <Remove name={name} onRemove={() => flow.removeEconomy(code)} />
                </li>
              ))}
            </ul>
          )}
          <GuidedPicker
            action={m.addEconomy} searchLabel={m.economyQuery} searchHint={m.economySearchHint}
            initialLabel={m.selectedEconomies} initialItems={economies} selected={economies}
            describe={economyOption} find={findGuidedEconomies}
            toggle={(item, selected) => selected ? flow.removeEconomy(item.code) : flow.addEconomy(item)}
          />
        </div>
      </fieldset>
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-2 text-base font-bold text-ink-heading">{m.years}</legend>
        <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {m.firstYear}
            <Input id="guided-intake-first-year" className={inputStyle} inputMode="numeric" maxLength={4} value={flow.from}
              onChange={(event) => flow.changeDetails({ from: event.target.value })} aria-describedby="guided-intake-years-help" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {m.lastYear}
            <Input id="guided-intake-last-year" className={inputStyle} inputMode="numeric" maxLength={4} value={flow.to}
              onChange={(event) => flow.changeDetails({ to: event.target.value })} aria-describedby="guided-intake-years-help" />
          </label>
        </div>
        <p id="guided-intake-years-help" className="text-sm text-ink-muted">{m.yearsHint}</p>
      </fieldset>
      <fieldset className={styles.field}>
        <legend>{m.indicators}</legend>
        {flow.indicators.length > 0 && (
          <ul className={styles.indicators} aria-label={m.selectedIndicators}>
            {flow.indicators.map((indicator) => {
              const { key, name, dataset, unit } = indicatorOption(indicator);
              return (
                <li key={key} className={styles.indicator}>
                  <div className={styles.optionText}>
                    <span className={styles.optionName}>{name}</span>
                    <span className={styles.metadata}>{[dataset, unit].filter(Boolean).join(" · ")}</span>
                  </div>
                  <Remove name={name} onRemove={() => flow.removeIndicator(key)} />
                </li>
              );
            })}
          </ul>
        )}
        <GuidedPicker
          action={m.addIndicator} searchLabel={m.indicatorQuery} searchHint={m.indicatorSearchHint}
          initialLabel={m.suggestions} initialItems={flow.suggested} selected={flow.indicators}
          describe={indicatorOption} find={searchIndicators} loadMetadata={getGuidedIndicatorMetadata}
          toggle={(item, selected) => selected ? flow.removeIndicator(guidedSeriesKey(item)) : flow.addIndicator(item)}
        />
      </fieldset>
    </>
  );
}
