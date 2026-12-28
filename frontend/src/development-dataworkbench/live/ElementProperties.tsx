import { ArrowDown, ArrowLeft, ArrowUp, Trash2 } from "lucide-react";
import { useEffect, useId } from "react";
import { cn } from "cn";

import { elementWidget } from "@/development-dataworkbench/domain/statistics";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { StatisticsProperties } from "@/development-dataworkbench/features/widgets/widget-statistics";
import { ELEMENT_KINDS } from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiElement, ChartContent, CombinedContent, ElementContent, ImageContent, TextContent } from "@/development-dataworkbench/services";
import { PropSection, TypeCard } from "@/development-dataworkbench/features/editor/property-ui";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";

import { change, moveElement, removeElement, replaceElement, useLive } from "./backend";
import { elementKindOf, figureViewOf, useFigureViews } from "./designs";
import { useElementFocus } from "./element-focus";
import { AltEditor, ChartStyles, FigureViews, TextEditor, withElement } from "./LiveWidget";

const e = messages.element;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The element picked in this widget, if it still has one there. */
export function usePickedElement(widget: WidgetModel | null): number | null {
  const focus = useElementFocus((state) => state.focus);
  const clear = useElementFocus((state) => state.clear);
  // Another widget selected, or none: the element picked in the last one is let go.
  const selected = widget?.id ?? null;
  useEffect(() => {
    if (focus && focus.widgetId !== selected) clear();
  }, [focus, selected, clear]);
  if (!widget || !focus || focus.widgetId !== widget.id || !("api" in widget.content)) return null;
  const { api } = widget.content;
  if (api.type !== "combined") return null;
  const count = (api.content as CombinedContent | null)?.elements.length ?? 0;
  return focus.at < count ? focus.at : null;
}

/**
 * The settings of one element of a widget (owner request 2026-12-20): what a single element had in its
 * own Properties. Its look, its text or picture, its place, and a way back to the whole widget.
 */
export function ElementProperties({ widget, at }: { widget: WidgetModel; at: number }) {
  const id = useId();
  const clear = useElementFocus((state) => state.clear);
  const pick = useElementFocus((state) => state.pick);
  const views = useFigureViews((state) => state.views);
  const editable = useLive((state) => state.report?.status === "draft" && !state.busy);
  if (!("api" in widget.content)) return null;
  const { api } = widget.content;
  const combined = api.content as CombinedContent;
  const element = combined.elements[at];
  const part = { ...api, type: element.type, content: element.content };
  // An element with no content yet is the one its plan names.
  const shape = (element.content ?? api.plan?.elements?.[at] ?? {}) as { chart_type?: string; figures?: "one" | "all" };
  const kind = elementKindOf({ type: element.type, chart_type: shape.chart_type, figures: shape.figures } as ApiElement);
  const name = messages.kinds[kind].label;
  const count = combined.elements.length;
  const save = (next: ElementContent) => change(api.id, { content: withElement(combined, at, next) });
  const move = (direction: "up" | "down") => {
    void moveElement(api.id, at, direction);
    pick(api.id, direction === "up" ? at - 1 : at + 1);
  };

  // The same look as the widget's Properties (owner's reference, 2026-12-20).
  return (
    <aside aria-label={e.propertiesOf(name)} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PropSection>
        <button
          type="button"
          onClick={clear}
          className={cn("inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-ink-muted hover:text-ink", FOCUS)}
        >
          <ArrowLeft aria-hidden className="size-4" />
          <span>{e.backToWidget}</span>
        </button>
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-kind`} className="text-sm text-ink-muted">
            {e.changeVisual}
          </label>
          <TypeCard
            id={`${id}-kind`}
            icon={getWidgetDefinition(kind).icon}
            value={kind}
            label={name}
            options={ELEMENT_KINDS.map((one) => ({ value: one, label: messages.kinds[one].label }))}
            disabled={!editable}
            describedBy={`${id}-kind-hint`}
            onChange={(next) => {
              if (ELEMENT_KINDS.includes(next) && next !== kind) void replaceElement(api.id, at, next);
            }}
          />
          <p id={`${id}-kind-hint`} className="text-xs text-ink-muted">
            {e.placeIn(at + 1, count, widget.title || messages.widget.untitled)}. {e.changeVisualHint}
          </p>
        </div>
      </PropSection>

      {element.type === "chart" && element.content ? (
        <PropSection title={messages.properties.sectionChart}>
          <ChartStyles content={element.content as ChartContent} onSave={save} />
        </PropSection>
      ) : null}
      {element.content && (element.type === "kpi" || element.type === "narrative" || element.type === "image") ? (
        <PropSection title={messages.properties.sectionContent}>
          {element.type === "kpi" ? <FigureViews api={part} view={figureViewOf(part, views)} onSave={save} /> : null}
          {element.type === "narrative" ? (
            <TextEditor widgetId={api.id} content={element.content as TextContent} onSave={(next) => save(next)} />
          ) : null}
          {element.type === "image" ? <AltEditor content={element.content as ImageContent} onSave={(next) => save(next)} /> : null}
        </PropSection>
      ) : null}

      <StatisticsProperties key={`${api.id}-${at}`} widget={elementWidget(widget, at)} />

      <PropSection title={e.place}>
        <div role="group" aria-label={e.place} className="flex gap-0.5 rounded-[10px] bg-surface-2 p-0.5">
          {[
            { label: e.up, full: undefined, Icon: ArrowUp, disabled: !editable || at === 0, onClick: () => move("up"), danger: false },
            { label: e.down, full: undefined, Icon: ArrowDown, disabled: !editable || at === count - 1, onClick: () => move("down"), danger: false },
            {
              label: e.removeShort,
              full: e.removeThis,
              Icon: Trash2,
              disabled: !editable || count < 2,
              onClick: () => {
                clear();
                void removeElement(api.id, at);
              },
              danger: true,
            },
          ].map(({ label, full, Icon, disabled, onClick, danger }) => (
            <button
              key={label}
              type="button"
              aria-label={full}
              title={full}
              disabled={disabled}
              onClick={onClick}
              className={cn(
                "flex min-h-8 min-w-0 flex-auto items-center justify-center gap-1 rounded-[8px] px-1.5 text-sm hover:bg-card disabled:opacity-40 pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0",
                danger ? "text-error" : "text-ink",
                FOCUS
              )}
            >
              <Icon aria-hidden />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </PropSection>
    </aside>
  );
}
