import { cn } from "cn";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import {
  PAGE_ARRANGEMENTS,
  arrangementCount,
  getArrangement,
  type PageArrangement,
  type PageArrangementId,
} from "@/development-dataworkbench/domain/page-layout";
import { PAGE_TEMPLATES, getPageTemplate, templateWidgetCount, type PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import { WIDGET_SIZES, type WidgetSize } from "@/development-dataworkbench/domain/widget";
import { TemplateDiagram } from "@/development-dataworkbench/features/editor/PageTemplatePanel";
import { messages } from "@/development-dataworkbench/platform/messages";

const g = messages.guidedFlow;

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4";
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

/** A vertical page with its widgets as plain boxes: how many fit, and how. */
function PageDiagram({ rows, across }: Pick<PageArrangement, "rows" | "across">) {
  return (
    <span className="mx-auto flex aspect-[4/5] w-full max-w-32 flex-col gap-1.5 rounded-lg border border-line bg-card p-2">
      {Array.from({ length: rows }, (_, row) => (
        <span key={row} className="flex min-h-0 flex-1 gap-1.5">
          {Array.from({ length: across }, (_, column) => (
            <span key={column} className="flex-1 rounded-[4px] bg-primary/45" />
          ))}
        </span>
      ))}
    </span>
  );
}

const WIDTH: Record<WidgetSize, string> = { third: "w-1/3", half: "w-1/2", full: "w-full" };

/** One widget of this size on an empty page. */
function SizeDiagram({ size }: { size: WidgetSize }) {
  return (
    <span className="mx-auto flex aspect-[4/5] w-full max-w-32 flex-col rounded-lg border border-line bg-card p-2">
      <span className={cn("h-1/3 rounded-[4px] bg-primary/45", WIDTH[size])} />
    </span>
  );
}

// Presentational (R-27). The guided flow's Layout step (owner request 2026-12-12): the size of the
// widgets, then how many of that size fit on a page and how. What will be built, and its cost, is said
// first, so it is in view before Build the report is pressed.
export function LayoutChoices({
  value,
  onChange,
  summary,
  freeform = false,
  onFreeform,
}: {
  value: PageArrangementId;
  onChange: (id: PageArrangementId) => void;
  /** "3 pages, 11 widgets. Estimated cost ..." */
  summary: string;
  /** Freeform is chosen, so no size or arrangement is. */
  freeform?: boolean;
  /** Offers Freeform as a layout, when the widgets are chosen already. */
  onFreeform?: () => void;
}) {
  const { size } = getArrangement(value);
  const forSize = (wanted: WidgetSize) => PAGE_ARRANGEMENTS.filter((arrangement) => arrangement.size === wanted);
  return (
    <>
      <p role="status" className="rounded-xl bg-tint px-4 py-3 text-sm text-ink-heading">
        {summary}
      </p>
      <fieldset className="min-w-0">
        <legend className={GROUP}>{g.widgetSize}</legend>
        <div className={GRID}>
          {WIDGET_SIZES.map((option) => (
            <ChoiceCard
              key={option}
              type="radio"
              name="guided-size"
              id={`guided-size-${option}`}
              checked={!freeform && size === option}
              onChange={() => onChange(forSize(option)[0].id)}
              title={g.widgetSizes[option].title}
              meta={g.widgetSizes[option].meta}
              diagram={<SizeDiagram size={option} />}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className={GROUP}>{g.perPage}</legend>
        <div className={GRID}>
          {forSize(size).map((arrangement) => (
            <ChoiceCard
              key={arrangement.id}
              type="radio"
              name="guided-layout"
              id={`guided-layout-${arrangement.id}`}
              checked={!freeform && value === arrangement.id}
              onChange={() => onChange(arrangement.id)}
              title={g.perPageTitle(arrangementCount(arrangement))}
              meta={g.arrangement(arrangement.rows, arrangement.across)}
              diagram={<PageDiagram rows={arrangement.rows} across={arrangement.across} />}
            />
          ))}
        </div>
      </fieldset>
      {onFreeform ? (
        <fieldset className="min-w-0">
          <legend className={GROUP}>{g.freeformLayoutGroup}</legend>
          <div className={GRID}>
            <ChoiceCard
              type="checkbox"
              name="guided-freeform"
              id="guided-freeform"
              checked={freeform}
              onChange={onFreeform}
              title={g.freeformTitle}
              meta={g.freeformLayoutMeta}
              diagram={<FreeformDiagram />}
            />
          </div>
        </fieldset>
      ) : null}
    </>
  );
}
