import { ArrowDown, ArrowLeft, ArrowUp, Trash2 } from "lucide-react";
import { useEffect, useId } from "react";
import { cn } from "cn";

import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { ELEMENT_KINDS, type ElementKind } from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { ApiElement, ChartContent, CombinedContent, ElementContent, ImageContent, TextContent } from "@/development-dataworkbench/services";
import { Button } from "@/components/ui/button";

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
  const shape = element.content as { chart_type?: string; figures?: "one" | "all" };
  const kind = elementKindOf({ type: element.type, chart_type: shape.chart_type, figures: shape.figures } as ApiElement);
  const name = messages.kinds[kind].label;
  const count = combined.elements.length;
  const save = (next: ElementContent) => change(api.id, { content: withElement(combined, at, next) });
  const move = (direction: "up" | "down") => {
    void moveElement(api.id, at, direction);
    pick(api.id, direction === "up" ? at - 1 : at + 1);
  };

  return (
    <aside aria-label={e.propertiesOf(name)} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      <div className="grid gap-2">
        <button
          type="button"
          onClick={clear}
          className={cn("inline-flex w-fit items-center gap-1 rounded-md text-sm font-semibold text-primary hover:underline", FOCUS)}
        >
          <ArrowLeft aria-hidden className="size-4" />
          {e.backToWidget}
        </button>
        <div>
          <h2 className="text-xl font-semibold">{name}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{e.placeIn(at + 1, count, widget.title || messages.widget.untitled)}</p>
        </div>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={`${id}-kind`} className="text-sm font-medium">
          {e.changeVisual}
        </label>
        <select
          id={`${id}-kind`}
          value={kind}
          disabled={!editable}
          aria-describedby={`${id}-kind-hint`}
          onChange={(event) => {
            const next = event.target.value as ElementKind;
            if (ELEMENT_KINDS.includes(next) && next !== kind) void replaceElement(api.id, at, next);
          }}
          className={cn("h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-ink disabled:opacity-50 pointer-coarse:h-11", FOCUS)}
        >
          {ELEMENT_KINDS.map((one) => (
            <option key={one} value={one}>
              {messages.kinds[one].label}
            </option>
          ))}
        </select>
        <p id={`${id}-kind-hint`} className="text-xs text-ink-muted">
          {e.changeVisualHint}
        </p>
      </div>

      {element.type === "chart" ? <ChartStyles content={element.content as ChartContent} onSave={save} /> : null}
      {element.type === "kpi" ? <FigureViews api={part} view={figureViewOf(part, views)} onSave={save} /> : null}
      {element.type === "narrative" ? (
        <TextEditor widgetId={api.id} content={element.content as TextContent} onSave={(next) => save(next)} />
      ) : null}
      {element.type === "image" ? <AltEditor content={element.content as ImageContent} onSave={(next) => save(next)} /> : null}

      <div role="group" aria-label={e.place} className="flex flex-wrap gap-2 border-t border-line pt-4">
        <Button type="button" variant="outline" size="sm" disabled={!editable || at === 0} onClick={() => move("up")}>
          <ArrowUp aria-hidden />
          {e.up}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={!editable || at === count - 1} onClick={() => move("down")}>
          <ArrowDown aria-hidden />
          {e.down}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!editable || count < 2}
          onClick={() => {
            clear();
            void removeElement(api.id, at);
          }}
          className="text-error"
        >
          <Trash2 aria-hidden />
          {e.removeThis}
        </Button>
      </div>
    </aside>
  );
}
