import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "cn";

import {
  CHART_COLORS,
  FIGURE_COLORS,
  FIGURE_SIZES,
  MOST_LETTERS,
  isLooked,
  keptLook,
  usualSwitch,
  withSeries,
  type ElementLook,
  type LookSwitch,
  type LookText,
} from "@/development-dataworkbench/domain/element-look";
import { isCrowded } from "@/development-dataworkbench/domain/ranked-series";
import { PROP_FIELD, PROP_FOCUS, PropSection, Segmented } from "@/development-dataworkbench/features/editor/property-ui";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiWidget, ChartContent, ElementContent, KpiContent } from "@/development-dataworkbench/services";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import { useLive } from "./backend";
import { figureViewOf, useFigureViews } from "./designs";
import { ChartStyles } from "./LiveWidget";

const m = messages.look;

// A text of the look. What is typed stays as it is typed until the text changes elsewhere, since the API trims it.
function LookField({
  part,
  also,
  label,
  value,
  usual,
  disabled,
  onChange,
}: {
  /** The part of the element it is. A double click on that part comes here. */
  part: LookText;
  /** Another part whose double click comes here too. */
  also?: LookText;
  label: string;
  value: string | undefined;
  /** What the data calls it: offered while there is no text. */
  usual?: string;
  disabled: boolean;
  onChange: (next: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const saved = value ?? "";
  const wanted = useViewStore((state) => state.propertyRequest?.part !== undefined && [part, also].includes(state.propertyRequest.part as LookText));
  useEffect(() => {
    if (!wanted) return;
    input.current?.scrollIntoView({ block: "nearest" });
    input.current?.focus();
    input.current?.select();
  }, [wanted]);
  const offered = usual?.slice(0, MOST_LETTERS);
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm text-ink-muted">
        {label}
      </label>
      <input
        ref={input}
        id={id}
        className={PROP_FIELD}
        maxLength={MOST_LETTERS}
        disabled={disabled}
        placeholder={m.none}
        value={typed !== null && typed.trim() === saved.trim() ? typed : saved}
        onChange={(event) => {
          setTyped(event.target.value);
          onChange(event.target.value);
        }}
      />
      {offered && saved === "" && !disabled ? (
        <button
          type="button"
          onClick={() => {
            onChange(offered);
            input.current?.focus();
          }}
          className={cn("w-fit rounded-sm text-start text-xs font-semibold break-words text-primary hover:underline pointer-coarse:min-h-11", PROP_FOCUS)}
        >
          {m.use(offered)}
        </button>
      ) : null}
    </div>
  );
}

/** One choice of several, as buttons. The chosen one is filled and bold, so it is not told by colour alone (R-20). */
function Shown({ options, disabled }: { options: { label: string; on: boolean; onToggle: () => void }[]; disabled: boolean }) {
  return (
    <div role="group" aria-label={m.show} className="grid gap-1.5">
      <span aria-hidden className="text-sm text-ink-muted">
        {m.show}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map(({ label, on, onToggle }) => (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={onToggle}
            className={cn(
              "min-h-8 rounded-button border px-3 text-sm disabled:opacity-50 pointer-coarse:min-h-11",
              on ? "border-chosen bg-chosen font-semibold text-white" : "border-line-strong/60 bg-card text-ink-muted hover:text-ink",
              PROP_FOCUS
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

// The name and the colour of one series. The colours open under the name, one row for all seven.
function SeriesRow({
  of,
  name,
  color,
  usual,
  colored,
  disabled,
  onChange,
}: {
  of: string;
  name: string | undefined;
  color: number | undefined;
  /** Its colour when none is chosen. */
  usual: number;
  colored: boolean;
  disabled: boolean;
  onChange: (patch: { name?: string; color?: number }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const saved = name ?? "";
  const now = color ?? usual;
  return (
    <li className="grid gap-1.5">
      <div className="flex items-center gap-2">
        {colored ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={m.colorOf(name || of, now)}
            title={m.colorOf(name || of, now)}
            disabled={disabled}
            onClick={() => setOpen(!open)}
            className={cn("grid size-9 shrink-0 place-items-center rounded-button bg-surface-2 hover:ring-1 hover:ring-line disabled:opacity-50 pointer-coarse:size-11", PROP_FOCUS)}
          >
            <span aria-hidden className="size-4 rounded-full" style={{ background: `var(--chart-${now})` }} />
          </button>
        ) : null}
        <input
          aria-label={m.nameOf(of)}
          className={PROP_FIELD}
          maxLength={MOST_LETTERS}
          disabled={disabled}
          placeholder={of}
          value={typed !== null && typed.trim() === saved.trim() ? typed : saved}
          onChange={(event) => {
            setTyped(event.target.value);
            onChange({ name: event.target.value });
          }}
        />
      </div>
      {open && colored ? (
        <div role="group" aria-label={m.colorsOf(name || of)} className="flex flex-wrap gap-1.5">
          {CHART_COLORS.map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={one === now}
              aria-label={m.color(one)}
              disabled={disabled}
              onClick={() => {
                onChange({ color: one === usual ? undefined : one });
                setOpen(false);
              }}
              className={cn("grid size-7 place-items-center rounded-button pointer-coarse:size-11", one === now && "ring-2 ring-ink-heading ring-offset-1", PROP_FOCUS)}
            >
              <span aria-hidden className="size-5 rounded-full" style={{ background: `var(--chart-${one})` }} />
            </button>
          ))}
        </div>
      ) : null}
    </li>
  );
}

const Lines = ({ children }: { children: ReactNode }) => <div className="grid gap-3">{children}</div>;

/**
 * Everything the author can change in how one element with data is drawn (owner request 2026-12-28): the titles of
 * the axes, what shows on a chart, the names and colours of its series, the columns of a table, the line under a
 * figure. Never a number. The range of an axis is left alone too: a cut axis makes a small change look like a big one.
 */
export function ElementAppearance({ api, onSave }: { api: ApiWidget; onSave: (next: ElementContent) => void }) {
  const views = useFigureViews((state) => state.views);
  const editable = useLive((state) => state.report?.status === "draft");
  const requested = useViewStore((state) => state.propertyRequest);
  // The field that was asked for has the focus by now (a field's effect runs before this one).
  useEffect(() => {
    if (requested?.part) useViewStore.getState().askProperty(null);
  }, [requested]);
  const { type, content } = api;
  if (!isLooked(type) || !content) return null;
  const look = (content as { look?: ElementLook }).look ?? {};
  const save = (patch: Partial<ElementLook>) => onSave({ ...content, look: keptLook(type, { ...look, ...patch }) } as ElementContent);
  const field = (part: LookText, usual?: string, also?: LookText) => (
    <LookField
      key={part}
      part={part}
      also={also}
      label={m.fields[part]}
      value={look[part]}
      usual={usual}
      disabled={!editable}
      onChange={(next) => save({ [part]: next })}
    />
  );
  const switches = (names: readonly LookSwitch[], labels: Partial<Record<LookSwitch, string>> = m.switches) => (
    <Shown
      disabled={!editable}
      options={names.map((name) => {
        const on = look[name] ?? usualSwitch(type, name);
        return { label: labels[name] ?? name, on, onToggle: () => save({ [name]: !on }) };
      })}
    />
  );

  if (type === "chart") {
    const chart = content as ChartContent;
    const pie = chart.chart_type === "pie";
    const crowded = isCrowded(chart.series);
    const many = chart.series.length > 1;
    // Many economies are drawn as lying bars: the names stand on the left, and need no title. The values run along the bottom.
    const ranked = crowded && (pie || chart.chart_type === "bar");
    const axes = !pie || ranked;
    const { title, unit } = chart.y;
    return (
      <>
        <PropSection title={messages.properties.sectionChart}>
          <ChartStyles content={chart} onSave={onSave} />
          <Lines>
            {field("heading")}
            {axes && !ranked ? field("x_title", chart.x?.title) : null}
            {axes ? field("y_title", unit && !title.includes(unit) ? `${title}, ${unit}` : title, ranked ? "x_title" : undefined) : null}
          </Lines>
          {switches([...(axes && !ranked ? (["x_labels"] as const) : []), ...(axes ? (["y_labels", "grid"] as const) : []), ...((pie || (many && chart.chart_type !== "scatter")) && !ranked ? (["legend"] as const) : []), "values"])}
        </PropSection>
        {many || !pie ? (
          <PropSection title={m.series}>
            <ul className="grid max-h-72 gap-2 overflow-y-auto p-0.5">
              {chart.series.map((one, index) => {
                const chosen = look.series?.find((held) => held.of === one.name);
                return (
                  <SeriesRow
                    key={one.name}
                    of={one.name}
                    name={chosen?.name}
                    color={chosen?.color}
                    usual={(index % 7) + 1}
                    colored={!crowded && !(many && chart.chart_type === "scatter")}
                    disabled={!editable}
                    onChange={(patch) => save({ series: withSeries(look, one.name, patch).series })}
                  />
                );
              })}
            </ul>
            <p className="text-xs text-ink-muted">{m.seriesHint}</p>
          </PropSection>
        ) : null}
      </>
    );
  }
  if (type === "table")
    return (
      <PropSection title={m.title}>
        {field("heading")}
        {field("label_title")}
        {field("value_title")}
        {switches(["stripes"])}
      </PropSection>
    );
  if (type === "map")
    return (
      <PropSection title={m.title}>
        {field("heading")}
        {switches(["values"], { values: m.mapValues })}
      </PropSection>
    );
  const figure = content as KpiContent;
  return (
    <PropSection title={m.title}>
      {field("heading")}
      {figureViewOf(api, views) === "one" ? field("caption", figure.items[0]?.label) : null}
      <div className="grid gap-1.5">
        <span className="text-sm text-ink-muted">{m.size}</span>
        <Segmented
          label={m.size}
          disabled={!editable}
          options={[{ value: "normal", label: m.sizes.normal }, ...FIGURE_SIZES.map((size) => ({ value: size, label: m.sizes[size] }))]}
          value={look.size ?? "normal"}
          onChange={(size) => save({ size: size === "normal" ? undefined : (size as ElementLook["size"]) })}
        />
      </div>
      <div className="grid gap-1.5">
        <span className="text-sm text-ink-muted">{m.figureColor}</span>
        <Segmented
          label={m.figureColor}
          disabled={!editable}
          options={[{ value: "normal", label: m.colors.normal }, ...FIGURE_COLORS.map((color) => ({ value: color, label: m.colors[color] }))]}
          value={look.color ?? "normal"}
          onChange={(color) => save({ color: color === "normal" ? undefined : (color as ElementLook["color"]) })}
        />
      </div>
      {switches(["unit"])}
    </PropSection>
  );
}
