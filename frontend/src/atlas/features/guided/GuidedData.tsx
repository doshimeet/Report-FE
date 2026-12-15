import { useState, type ReactNode } from "react";
import { Check, Plus, X } from "lucide-react";

import { messages } from "@/atlas/platform/messages";
import { findGuidedEconomies, findGuidedIndicators, type GuidedIndicator } from "@/atlas/services/guided";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { guidedSeriesKey, type GuidedIntakeFlow } from "./use-guided-intake";

const m = messages.guidedIntake;
const inputStyle = "h-11 text-base";

function Search<T>({
  id, label, placeholder, initialQuery = "", suggestions = [], find, render,
}: {
  id: string;
  label: string;
  placeholder: string;
  initialQuery?: string;
  suggestions?: T[];
  find: (query: string) => Promise<T[]>;
  render: (items: T[]) => ReactNode;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<T[] | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const items = results ?? suggestions;

  async function search() {
    if (pending || query.trim().length < 2) return;
    setPending(true);
    setFailed(false);
    try {
      setResults(await find(query.trim()));
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-ink">{label}</label>
      <div className="flex gap-2">
        <Input
          id={id} type="search" value={query} placeholder={placeholder} maxLength={100}
          disabled={pending}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void search();
            }
          }}
          className={inputStyle}
        />
        <Button type="button" variant="outline" onClick={() => void search()}
          disabled={pending || query.trim().length < 2} className="h-11">
          {m.search}
        </Button>
      </div>
      {pending ? <p role="status" className="text-sm text-ink-muted">{m.searching}</p> : null}
      {failed ? <p role="alert" className="text-sm text-error">{m.searchError}</p> : null}
      {results?.length === 0 ? <p role="status" className="text-sm text-ink-muted">{m.nothingFound}</p> : null}
      {items.length ? (
        <div className="mt-2 flex flex-col gap-1">
          <p className="text-sm font-semibold text-ink-muted">{results ? m.results : m.suggestions}</p>
          {render(items)}
        </div>
      ) : null}
    </div>
  );
}

function Selected({ items }: { items: { key: string; title: string; detail?: string; remove: () => void }[] }) {
  return items.length ? (
    <ul className="flex flex-col gap-1" aria-label={m.selected}>
      {items.map((item) => (
        <li key={item.key} className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3">
          <div className="min-w-0 py-2 text-sm">
            <span className="font-semibold text-ink">{item.title}</span>
            {item.detail ? <span className="block text-ink-muted">{item.detail}</span> : null}
          </div>
          <Button aria-label={m.remove(item.title)} type="button" size="icon" variant="ghost"
            className="size-11 shrink-0" onClick={item.remove}>
            <X aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  ) : null;
}

function IndicatorChoices({ items, flow }: { items: GuidedIndicator[]; flow: GuidedIntakeFlow }) {
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {items.map((indicator) => {
        const key = guidedSeriesKey(indicator);
        const selected = flow.indicators.some((item) => guidedSeriesKey(item) === key);
        return (
          <li key={key} className="px-3 py-1">
            <button type="button" aria-pressed={selected}
              onClick={() => selected ? flow.removeIndicator(key) : flow.addIndicator(indicator)}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-sm py-2 text-start hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{indicator.name}</span>
                <span className="block text-sm text-ink-muted">
                  {[indicator.dataset, indicator.unit].filter(Boolean).join(" · ")}
                </span>
              </span>
              {selected ? <Check aria-hidden className="size-4 shrink-0 text-primary" /> :
                <Plus aria-hidden className="size-4 shrink-0 text-primary" />}
            </button>
            {indicator.definition ? (
              <details className="pb-2 text-sm text-ink-muted">
                <summary className="w-fit cursor-pointer font-medium">{m.definition}</summary>
                <p className="mt-2 max-w-prose">{indicator.definition}</p>
              </details>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function GuidedData({ flow }: { flow: GuidedIntakeFlow }) {
  const ask = flow.mode === "freeform" ? flow.missing : null;
  return (
    <>
      {flow.discoveryIssue ? <p role="status" className="text-sm text-ink-muted">{m.guidanceUnavailable}</p> : null}
      {(!ask || ask.economy) && (
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-2 text-base font-bold text-ink-heading">{m.economies}</legend>
        <Selected items={flow.economies.map((item) => ({
          key: item.code, title: item.name, remove: () => flow.removeEconomy(item.code),
        }))} />
        <Search id="guided-intake-economy" label={m.economyQuery} placeholder={m.economyPlaceholder}
          find={findGuidedEconomies}
          render={(items) => (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {items.map((item) => {
                const selected = flow.economies.some(({ code }) => code === item.code);
                return (
                  <li key={item.code}>
                    <button type="button" aria-pressed={selected}
                      className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-start text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                      onClick={() => selected ? flow.removeEconomy(item.code) : flow.addEconomy(item)}>
                      <span>{item.name}</span>
                      {selected ? <Check aria-hidden className="size-4 shrink-0" /> :
                        <Plus aria-hidden className="size-4 shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        />
      </fieldset>
      )}
      {(!ask || ask.period) && (
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-2 text-base font-bold text-ink-heading">{m.years}</legend>
        <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {m.firstYear}
            <Input id="guided-intake-first-year" className={inputStyle} inputMode="numeric" maxLength={4} value={flow.from}
              onChange={(event) => flow.setFrom(event.target.value)} aria-describedby="guided-intake-years-help" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {m.lastYear}
            <Input id="guided-intake-last-year" className={inputStyle} inputMode="numeric" maxLength={4} value={flow.to}
              onChange={(event) => flow.setTo(event.target.value)} aria-describedby="guided-intake-years-help" />
          </label>
        </div>
        <p id="guided-intake-years-help" className="text-sm text-ink-muted">{m.yearsHint}</p>
      </fieldset>
      )}
      {(!ask || ask.indicator) && (
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-2 text-base font-bold text-ink-heading">{m.indicators}</legend>
        <Selected items={flow.indicators.map((item) => ({
          key: guidedSeriesKey(item), title: item.name, detail: item.dataset,
          remove: () => flow.removeIndicator(guidedSeriesKey(item)),
        }))} />
        <Search key={flow.indicatorQuery} id="guided-intake-indicator" label={m.indicatorQuery} placeholder={m.indicatorPlaceholder}
          initialQuery={flow.indicatorQuery} suggestions={flow.suggested}
          find={(query) => findGuidedIndicators(query, flow.economies.map(({ code }) => code))}
          render={(items) => <IndicatorChoices items={items} flow={flow} />}
        />
      </fieldset>
      )}
    </>
  );
}
