import { useState, type FormEvent } from "react";

import type { WidgetKind } from "@/atlas/domain/widget";
import { economyName as displayEconomyName, findTile } from "@/atlas/domain/tile-map";
import { addConfiguredWidget, useLive, type WidgetInsertTarget } from "@/atlas/live/backend";
import { indicatorKey, liveDisplay, liveWidgetInput } from "@/atlas/live/palette";
import { messages } from "@/atlas/platform/messages";
import type { ApiReport, IndicatorRef } from "@/atlas/services";
import { findGuidedIndicators } from "@/atlas/services/guided";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

const m = messages.widgetSetup;
const control = "h-11 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring";
type Choice = { value: IndicatorRef; label: string };

function reportChoices(report: ApiReport): Choice[] {
  const known = new Map(report.intake.indicators.map((value) => [indicatorKey(value), { value, label: value.id }]));
  for (const page of report.pages) {
    for (const widget of page.widgets) {
      if (widget.plan) {
        for (const ref of [widget.plan.indicator, ...(widget.plan.additional_indicators ?? [])]) {
          if (ref.name) known.set(indicatorKey(ref), {
            value: { source: ref.source, database: ref.database, id: ref.id },
            label: ref.name,
          });
        }
      }
    }
  }
  return [...known.values()];
}

function economyName(code: string) {
  const tile = findTile(code);
  return tile ? displayEconomyName(tile.iso2, code) : code;
}

function WidgetFields({ report, kind, target, onClose }: {
  report: ApiReport; kind: WidgetKind; target?: WidgetInsertTarget; onClose: () => void;
}) {
  const display = liveDisplay(kind);
  const snapshot = display === "pie" || display === "map" || display === "stats";
  const multipleEconomies = display === "pie" || display === "map" || display === "scatter";
  const [choices, setChoices] = useState(() => reportChoices(report));
  const [selected, setSelected] = useState(() => [
    choices[0] ? indicatorKey(choices[0].value) : "",
    display === "scatter" && choices[1] ? indicatorKey(choices[1].value) : "", "", "",
  ]);
  const standalone = report.intake.economies.length === 0;
  const [fixedEconomies, setEconomies] = useState(() =>
    display === "stats" ? report.intake.economies.slice(0, 1) : report.intake.economies
  );
  const [codes, setCodes] = useState("");
  const [firstYear, setFirstYear] = useState("");
  const [lastYear, setLastYear] = useState("");
  const economies = standalone ? [...new Set(codes.toUpperCase().split(/[,\s]+/).filter(Boolean))] : fixedEconomies;
  const period = standalone ? { from: Number(firstYear), to: Number(lastYear) } : report.intake.period;
  const validPeriod = !standalone || (period.from >= 1800 && period.to <= 2200 && period.to >= period.from);
  const validEconomies = economies.every((code) => /^[A-Z]{3}$/.test(code));
  const [year, setYear] = useState(snapshot ? String(period.to) : "");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<string[] | null>(null);
  const [slot, setSlot] = useState(0);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const labels = display === "scatter" ? [m.x, m.y] : display === "stats" ?
    [m.indicator, m.extra(2), m.extra(3), m.extra(4)] : [m.indicator];
  const yearValid = /^(?:\d{4})$/.test(year) && Number(year) >= period.from && Number(year) <= period.to;
  const required = selected[0] && (display !== "scatter" || selected[1]);
  const ready = Boolean(required) && validPeriod && validEconomies && (display !== "stats" || economies.length === 1) && ((!snapshot && !year) || yearValid) &&
    economies.length >= (display === "pie" ? 2 : 1);

  function choose(index: number, value: string) {
    setSelected((before) => before.map((key, at) => at === index ? value : key));
    setError("");
  }

  async function search() {
    if (searching || query.trim().length < 2) return;
    setSearching(true);
    setSearchError(false);
    setResults(null);
    try {
      const matches = await findGuidedIndicators(query.trim(), validEconomies ? economies : []);
      const found = matches.map((item) => ({
        value: { source: "data360", database: item.database, id: item.id },
        label: `${item.name} · ${item.dataset}`,
      }));
      setChoices((before) => {
        const all = new Map(before.map((choice) => [indicatorKey(choice.value), choice]));
        for (const item of found) all.set(indicatorKey(item.value), item);
        return [...all.values()];
      });
      setResults(found.map(({ value }) => indicatorKey(value)));
    } catch {
      setSearchError(true);
    } finally {
      setSearching(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || saving) return;
    const picked = selected.flatMap((key) => choices.find(({ value }) => indicatorKey(value) === key) ?? []);
    const [first, ...rest] = picked;
    if (!first) return;
    setSaving(true);
    setError("");
    try {
      const input = liveWidgetInput(kind);
      const widgetTitle = messages.kinds[kind].defaultTitle;
      const title = !display ? undefined : display === "stats" ? widgetTitle :
        [widgetTitle, picked.map(({ label }) => label.split(" · ")[0]).join(" / ")].join(" · ").slice(0, 200).trim();
      const saved = await addConfiguredWidget({
        ...input, title, indicator: first.value, additional_indicators: rest.map(({ value }) => value),
        economies, ...(year ? { year: Number(year) } : {}), ...(standalone ? { period } : {}),
      }, target);
      if (saved) onClose();
      else setError(useLive.getState().notice ?? m.error);
    } finally {
      setSaving(false);
    }
  }

  const hint = display === "pie" ? m.pieHint : display === "scatter" ? m.scatterHint :
    display === "stats" ? m.statsHint : null;
  return (
    <Sheet open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <SheetContent side="end" className="p-0" aria-describedby="widget-data-intro">
        <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
          <header className="border-b border-border px-5 py-4">
            <SheetTitle>{m.title(messages.kinds[kind].label)}</SheetTitle>
            <p id="widget-data-intro" className="mt-1 text-sm text-ink-muted">{m.intro}</p>
          </header>
          <fieldset disabled={saving} className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-5 py-4">
            {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
            {standalone ? <div className="grid gap-3 rounded-md border border-border p-3">
              <label className="grid gap-1 text-sm font-semibold">Economy codes
                <Input placeholder="KEN, RWA" value={codes} onChange={(event) => setCodes(event.target.value)} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1 text-sm font-semibold">First year<Input type="number" min="1800" max="2200" value={firstYear}
                  onChange={(event) => setFirstYear(event.target.value)} /></label>
                <label className="grid gap-1 text-sm font-semibold">Last year<Input type="number" min="1800" max="2200" value={lastYear}
                  onChange={(event) => { setLastYear(event.target.value); if (snapshot) setYear(event.target.value); }} /></label>
              </div>
            </div> : null}
            {labels.map((label, index) => (
              <label key={label} className="grid gap-1 text-sm font-semibold">
                {label}
                <select className={control} value={selected[index]} onChange={(event) => choose(index, event.target.value)}>
                  <option value="">{index === 0 || display === "scatter" ? m.select : m.noAdditional}</option>
                  {choices.map(({ value, label: name }) => {
                    const key = indicatorKey(value);
                    return <option value={key} key={key}
                      disabled={selected.some((chosen, at) => at !== index && chosen === key)}>{name}</option>;
                  })}
                </select>
              </label>
            ))}
            <div className="grid gap-2">
              <label htmlFor="widget-data-search" className="text-sm font-semibold">{m.searchLabel}</label>
              {labels.length > 1 ? (
                <select className={control} value={slot} aria-label={m.searchTarget}
                  onChange={(event) => setSlot(Number(event.target.value))}>
                  {labels.map((label, index) => <option key={label} value={index}>{label}</option>)}
                </select>
              ) : null}
              <div className="flex gap-2">
                <Input id="widget-data-search" type="search" maxLength={100} value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void search(); } }} />
                <Button type="button" variant="outline" disabled={searching || query.trim().length < 2}
                  onClick={() => void search()}>{m.search}</Button>
              </div>
              {searching ? <p role="status" className="text-sm text-ink-muted">{m.searching}</p> : null}
              {searchError ? <p role="alert" className="text-sm text-error">{m.searchFailed}</p> : null}
              {results?.length === 0 ? <p role="status" className="text-sm text-ink-muted">{m.noResults}</p> : null}
              {results?.length ? (
                <ul className="max-h-44 divide-y divide-border overflow-auto rounded-md border border-border">
                  {choices.filter(({ value }) => results.includes(indicatorKey(value))).map(({ value, label }) => {
                    const key = indicatorKey(value);
                    return (
                      <li key={key}>
                        <button type="button" aria-pressed={selected[slot] === key}
                          disabled={selected.some((chosen, at) => at !== slot && chosen === key)}
                          className="min-h-11 w-full px-3 py-1.5 text-start text-sm hover:bg-accent disabled:opacity-50"
                          onClick={() => choose(slot, key)}>{label}</button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
            {display === "stats" && !standalone ? (
              <label className="grid gap-1 text-sm font-semibold">{m.economy}
                <select className={control} value={economies[0]} onChange={(event) => setEconomies([event.target.value])}>
                  {report.intake.economies.map((code) => <option key={code} value={code}>{economyName(code)}</option>)}
                </select>
              </label>
            ) : null}
            {multipleEconomies && !standalone ? (
              <fieldset className="rounded-md border border-border px-3">
                <legend className="px-1 text-sm font-semibold">{m.economies}</legend>
                <div className="grid max-h-40 overflow-auto sm:grid-cols-2">
                  {report.intake.economies.map((code) => (
                    <label className="flex min-h-10 items-center gap-2 text-sm" key={code}>
                      <input type="checkbox" checked={economies.includes(code)}
                        onChange={(event) => setEconomies(event.target.checked ?
                          [...economies, code] : economies.filter((item) => item !== code))} />
                      {economyName(code)}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            {snapshot || display === "scatter" ? (
              <label className="grid gap-1 text-sm font-semibold">{m.year}
                <Input type="number" inputMode="numeric" min={period.from} max={period.to}
                  placeholder={display === "scatter" ? m.fullPeriod : undefined}
                  value={year} onChange={(event) => setYear(event.target.value)} aria-invalid={!!year && !yearValid} />
              </label>
            ) : null}
          </fieldset>
          <footer className="flex shrink-0 flex-col gap-2 border-t border-border p-4">
            {error ? <p role="alert" className="text-sm font-semibold text-error">{error}</p> : null}
            {saving ? <p role="status" className="text-sm text-ink-muted">{m.saving}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>{m.close}</Button>
              <Button type="submit" disabled={!ready || saving}>{messages.palette.add}</Button>
            </div>
          </footer>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function WidgetSetupSheet({ kind, target, onClose }: { kind: WidgetKind; target?: WidgetInsertTarget; onClose: () => void }) {
  const report = useLive((state) => state.report);
  return report ? <WidgetFields key={report.id} report={report} kind={kind} target={target} onClose={onClose} /> : null;
}
