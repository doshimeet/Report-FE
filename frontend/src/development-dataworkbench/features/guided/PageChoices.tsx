import { cn } from "cn";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import {
  PAGE_ARRANGEMENTS,
  arrangementCount,
  getArrangement,
  type PageArrangementId,
} from "@/development-dataworkbench/domain/page-layout";
import { PAGE_TEMPLATES, getPageTemplate, templateWidgetCount, type PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import { WIDGET_SIZES, type WidgetSize } from "@/development-dataworkbench/domain/widget";
import { TemplateDiagram } from "@/development-dataworkbench/features/editor/PageTemplatePanel";
import type { IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import type { WidgetStructure } from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";

import { LayoutPreview } from "./LayoutPreview";

const g = messages.guidedFlow;

const TEMPLATE_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3";
const GROUP = "mb-2 text-base font-semibold text-ink-heading";

// One choice as a card over a native checkbox or radio, so the keyboard, the grouping and the checked
// state come from the browser (R-21). The chosen card is filled navy with white text and has no tick
// (owner request 2026-12-12).
function ChoiceCard({
  type,
  name,
  id,
  checked,
  onChange,
  title,
  meta,
  description,
  mark,
  diagram,
  describedBy,
}: {
  type: "checkbox" | "radio";
  name: string;
  id: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  meta: string;
  description?: string;
  /** A chosen template's place in the order: "No. 2". */
  mark?: string;
  diagram: ReactNode;
  describedBy?: string;
}) {
  return (
    <label className="relative flex min-w-0 cursor-pointer">
      <input
        id={id}
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        aria-describedby={describedBy}
        className="peer sr-only"
      />
      <span
        className={cn(
          "flex w-full min-w-0 flex-col gap-2 rounded-sm border p-3 transition-colors",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
          checked ? "border-chosen bg-chosen text-white" : "border-line bg-card hover:border-line-strong hover:bg-tint-hover"
        )}
      >
        <span aria-hidden className="block">
          {diagram}
        </span>
        <span className="flex flex-col gap-0.5">
          <span className={cn("text-sm leading-snug font-bold", checked ? "text-white" : "text-ink-heading")}>
            {title}
          </span>
          <span className="sr-only">, </span>
          {description ? (
            <span className={cn("text-xs leading-5", checked ? "text-white/90" : "text-ink-muted")}>{description} </span>
          ) : null}
          <span className={cn("text-xs", checked ? "text-white/90" : "text-ink-muted")}>{meta}</span>
        </span>
        {checked && mark ? (
          <span className="absolute end-2 top-2 inline-flex h-6 items-center rounded-[4px] bg-white px-2 text-xs font-bold text-navy">
            {mark}
          </span>
        ) : null}
      </span>
    </label>
  );
}

/** A canvas with widgets placed anywhere, and no pages. */
function FreeformDiagram() {
  return (
    <span className="relative mx-auto block aspect-[4/5] w-full max-w-32 rounded-lg border border-dashed border-line bg-card">
      <span className="absolute start-[12%] top-[10%] h-[22%] w-[45%] rounded-[4px] bg-primary/45" />
      <span className="absolute end-[10%] top-[28%] h-[30%] w-[35%] rounded-[4px] bg-primary/45" />
      <span className="absolute start-[20%] bottom-[12%] h-[20%] w-[55%] rounded-[4px] bg-primary/45" />
    </span>
  );
}

// The guided flow's Template step: the three templates recommended from the answers so far, already
// chosen, with the rest behind a button (owner request 2026-12-15). The rest is open from the start when
// one of them is chosen, so a choice is never hidden. The pages follow the order chosen.
export function TemplateChoices({
  suggested,
  chosen,
  onToggle,
  error,
  freeform,
  onFreeform,
}: {
  suggested: readonly PageTemplateId[];
  chosen: readonly PageTemplateId[];
  onToggle: (id: PageTemplateId) => void;
  error: boolean;
  /** Freeform is chosen: no templates, a freeform canvas. Choosing a template turns it off. */
  freeform: boolean;
  onFreeform: () => void;
}) {
  const others = PAGE_TEMPLATES.map((t) => t.id).filter((id) => !suggested.includes(id));
  const [showAll, setShowAll] = useState(() => others.some((id) => chosen.includes(id)));
  const group = (legend: string, ids: readonly PageTemplateId[]) => (
      <fieldset className="min-w-0">
        <legend className={GROUP}>{legend}</legend>
        <div className={TEMPLATE_GRID}>
          {ids.map((id) => {
            const template = getPageTemplate(id);
            const place = chosen.indexOf(id);
            return (
              <ChoiceCard
                key={id}
                type="checkbox"
                name="guided-template"
                id={`guided-template-${id}`}
                checked={!freeform && place !== -1}
                onChange={() => onToggle(id)}
                title={messages.pageTemplate.names[id]}
                description={messages.pageTemplate.descriptions[id]}
                meta={messages.layout.widgets(templateWidgetCount(template))}
                mark={g.templateOrder(place + 1)}
                diagram={<TemplateDiagram template={template} />}
                describedBy={error ? "guided-templates-error" : undefined}
              />
            );
          })}
        </div>
      </fieldset>
    );
  return (
    <>
      {error ? (
        <p id="guided-templates-error" role="alert" className="text-sm font-semibold text-error">
          {g.templatesError}
        </p>
      ) : null}
      {group(g.templatesSuggested, suggested)}
      {showAll ? group(g.templatesOther, others) : null}
      <button
        type="button"
        aria-expanded={showAll}
        onClick={() => setShowAll(!showAll)}
        className="inline-flex min-h-8 w-fit items-center gap-1.5 rounded-[6px] border border-line-strong/60 bg-card px-3 text-[0.8125rem] pointer-coarse:min-h-11 font-semibold text-ink-heading transition-colors hover:bg-tint-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        {showAll ? g.templatesFewer : g.templatesMore(others.length)}
        <ChevronDown aria-hidden className={cn("size-4 transition-transform", showAll && "rotate-180")} />
      </button>
      <fieldset className="min-w-0">
        <legend className={GROUP}>{g.freeformGroup}</legend>
        <div className={TEMPLATE_GRID}>
          <ChoiceCard
            type="checkbox"
            name="guided-freeform"
            id="guided-freeform"
            checked={freeform}
            onChange={onFreeform}
            title={g.freeformTitle}
            meta={g.freeformMeta}
            diagram={<FreeformDiagram />}
          />
        </div>
      </fieldset>
      <p role="status" className="sr-only">
        {freeform ? g.freeformChosen : g.templatesChosen(chosen.length)}
      </p>
    </>
  );
}

/** One choice of a few short ones, side by side in one frame, over native radios (R-21). The chosen one is
 *  raised and bold, so it is not told by colour alone (R-20). */
function Segments<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { id: T; label: string; /** Said after the label, not shown. */ spoken?: string; mark?: ReactNode }[];
  /** Null when none is chosen. */
  value: T | null;
  onChange: (id: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[0.8125rem] font-medium text-ink-muted">{legend}</legend>
      <div className="inline-flex max-w-full gap-0.5 rounded-lg border border-line bg-surface-2 p-0.5">
        {options.map((option) => {
          const checked = option.id === value;
          return (
            <label key={option.id} className="relative min-w-0 cursor-pointer">
              <input type="radio" name={name} id={`${name}-${option.id}`} checked={checked} onChange={() => onChange(option.id)} className="peer sr-only" />
              <span
                className={cn(
                  "flex h-8 items-center gap-2 rounded-md border px-3 text-[0.8125rem] transition-colors pointer-coarse:h-11",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring peer-focus-visible:outline-solid",
                  checked ? "border-line-strong/50 bg-card font-semibold text-ink-heading shadow-sm" : "border-transparent text-ink-muted hover:text-ink"
                )}
              >
                {option.mark}
                <span>{option.label}</span>
                {option.spoken ? <span className="sr-only">{option.spoken}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** A page a few pixels tall with its places drawn in. */
function PageMark({ rows, across, only = false }: { rows: number; across: number; /** Fills the first place alone. */ only?: boolean }) {
  return (
    <span aria-hidden className="grid h-4 w-3.5 shrink-0 gap-px" style={{ gridTemplateColumns: `repeat(${across}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}>
      {Array.from({ length: rows * across }, (_, at) => (
        <span key={at} className={cn("rounded-[1px] bg-current", only && at > 0 ? "opacity-20" : "opacity-70")} />
      ))}
    </span>
  );
}

const ACROSS: Record<WidgetSize, number> = { third: 3, half: 2, full: 1 };

// Presentational (R-27). The guided flow's Layout step: a row of short choices, and under it the report
// itself, which changes with them (owner request 2026-12-21: the preview is what the step is about).
export function LayoutChoices({
  value,
  onChange,
  summary,
  freeform = false,
  onFreeform,
  widgets,
  data = [],
}: {
  value: PageArrangementId;
  onChange: (id: PageArrangementId) => void;
  /** "11 widgets on 3 pages" */
  summary: string;
  /** Freeform is chosen, so no size or arrangement is. */
  freeform?: boolean;
  /** Offers Freeform as a layout, when the widgets are chosen already. */
  onFreeform?: () => void;
  /** The report's widgets, where they are chosen already: they are then shown in the layout. */
  widgets?: readonly WidgetStructure[];
  data?: readonly IndicatorData[];
}) {
  const { size } = getArrangement(value);
  const forSize = (wanted: WidgetSize) => PAGE_ARRANGEMENTS.filter((arrangement) => arrangement.size === wanted);
  return (
    <>
      <div className="flex flex-wrap gap-x-8 gap-y-5">
        {onFreeform ? (
          <Segments
            legend={g.format}
            name="guided-format"
            options={[
              { id: "pages", label: g.formatPages },
              { id: "freeform", label: g.freeformTitle, spoken: `. ${g.freeformLayoutMeta}` },
            ]}
            value={freeform ? "freeform" : "pages"}
            onChange={onFreeform}
          />
        ) : null}
        {freeform ? null : (
          <>
            <Segments
              legend={g.widgetSize}
              name="guided-size"
              options={WIDGET_SIZES.map((option) => ({
                id: option,
                label: g.widgetSizes[option].title,
                spoken: `. ${g.widgetSizes[option].meta}`,
                mark: <PageMark rows={2} across={ACROSS[option]} only />,
              }))}
              value={size}
              onChange={(option) => onChange(forSize(option)[0].id)}
            />
            <Segments
              legend={g.perPage}
              name="guided-layout"
              options={forSize(size).map((arrangement) => ({
                id: arrangement.id,
                label: String(arrangementCount(arrangement)),
                spoken: `${g.perPageSpoken}, ${g.arrangement(arrangement.rows, arrangement.across)}`,
                mark: <PageMark rows={arrangement.rows} across={arrangement.across} />,
              }))}
              value={value}
              onChange={onChange}
            />
          </>
        )}
      </div>
      {widgets && widgets.length > 0 ? (
        <LayoutPreview widgets={widgets} data={data} layout={value} freeform={freeform} summary={summary} />
      ) : (
        <p role="status" className="text-sm text-ink-muted">
          {summary}
        </p>
      )}
    </>
  );
}
