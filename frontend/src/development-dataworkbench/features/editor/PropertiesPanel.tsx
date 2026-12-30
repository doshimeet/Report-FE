import { useId, useState } from "react";

import { sectionOf } from "@/development-dataworkbench/domain/report-sections";
import {
  MAX_WIDGET_HEIGHT,
  MAX_WIDGET_WIDTH,
  MIN_WIDGET_WIDTH,
  WIDGET_SIZES,
  dimensionsPatch,
  fitsContent,
  isElement,
  isWidgetSize,
  minWidgetHeight,
  widgetHeight,
  widgetWidth,
  type WidgetModel,
  type WidgetPatch,
} from "@/development-dataworkbench/domain/widget";
import { showsTitle } from "@/development-dataworkbench/features/widget-shell/element-caption";
import { AddElement, useElementRows } from "@/development-dataworkbench/live/ElementDrop";
import { ElementProperties, usePickedElement } from "@/development-dataworkbench/live/ElementProperties";
import { ElementAppearance } from "@/development-dataworkbench/live/ElementAppearance";
import type { WidgetKind } from "@/development-dataworkbench/domain/widget";
import { StatisticsProperties } from "@/development-dataworkbench/features/widgets/widget-statistics";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import { Textarea } from "@/components/ui/textarea";

import { PROP_FIELD, PropRow, PropSection, Segmented, TypeCard } from "./property-ui";
import { SectionList, type SectionHandlers } from "./SectionList";

// One number field for the width or the height. It keeps its own text while typing and applies the
// value on blur or Enter, clamped to the limits, so typing "5" on the way to "500" is not clamped.
function DimensionField({
  id,
  label,
  value,
  min,
  max,
  describedBy,
  onCommit,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  describedBy: string;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  // Follow the widget when it is resized elsewhere (drag, preset): adjust state while rendering.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setText(String(value));
  }
  const commit = () => {
    const parsed = Number(text);
    if (!Number.isFinite(parsed) || text.trim() === "") {
      setText(String(value));
      return;
    }
    onCommit(parsed);
  };
  return (
    <PropRow label={label} htmlFor={id}>
      <input
        id={id}
        className={PROP_FIELD}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        aria-describedby={describedBy}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
        }}
      />
    </PropRow>
  );
}

// Presentational (R-27). Common properties first (title, description, citation, size), then
// whatever the widget type adds through its registry entry (R-29).
export function PropertiesPanel({
  widget,
  onChange,
  sections,
  visuals,
}: {
  widget: WidgetModel | null;
  onChange: (patch: WidgetPatch) => void;
  /** The visuals the widget's data can switch to, its own first, and the change. The only place a
   *  chart is turned into another type (owner request 2026-12-20). */
  visuals?: { options: readonly { type: WidgetKind; label: string }[]; onChange: (kind: WidgetKind) => void };
  /** The section list (order, move, delete). Absent: no list. */
  sections?: SectionHandlers;
}) {
  const id = useId();
  const elementRows = useElementRows(widget);
  const picked = usePickedElement(widget);

  if (!widget) {
    return (
      <aside className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
        <h2 className="text-xl font-semibold">{messages.properties.title}</h2>
        <p className="text-base font-medium">{messages.properties.emptyTitle}</p>
        <p className="text-sm text-muted-foreground">
          {messages.properties.emptyBody}
        </p>
      </aside>
    );
  }

  // An element picked inside the widget: its own settings (owner request 2026-12-20).
  if (picked !== null) return <ElementProperties key={`${widget.id}-${picked}`} widget={widget} at={picked} />;

  const definition = getWidgetDefinition(widget.content.type);
  const Editor = definition.Editor;
  // A proposed widget has no data yet: title, description and size only.
  const proposed = widget.proposed === true;
  // A single element has no title or sections. The name of its data shows in the line under it.
  const element = isElement(widget.content.type);
  const named = !element || showsTitle(widget);
  const section = sectionOf(widget);
  const lowest = minWidgetHeight(widget);

  const api = !proposed && "api" in widget.content ? widget.content.api : null;
  const p = messages.properties;
  // Sections with a heading, labels on the left and grey filled fields (owner's reference, 2026-12-20).
  return (
    <aside className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PropSection>
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-visual`} className="text-sm text-ink-muted">
            {p.widgetType}
          </label>
          <TypeCard
            id={`${id}-visual`}
            icon={definition.icon}
            value={widget.content.type}
            label={definition.label}
            options={proposed ? undefined : visuals?.options.map(({ type: kind, label }) => ({ value: kind, label }))}
            onChange={visuals?.onChange}
          />
        </div>
      </PropSection>

      <PropSection title={p.sectionContent}>
        {named ? (
          <PropRow label={element && !section ? messages.element.fieldTitle : p.fieldTitle} htmlFor={`${id}-title`}>
            <input
              id={`${id}-title`}
              className={PROP_FIELD}
              value={widget.title}
              onChange={(event) => onChange({ title: event.target.value })}
            />
          </PropRow>
        ) : null}
        {sections && !element ? <SectionList widget={widget} handlers={sections} elements={elementRows} /> : null}
        {section ? null : <AddElement widget={widget} />}
        {proposed ? (
          <p className="text-xs text-ink-muted">{definition.apiText ? messages.live.proposedHint : p.proposedHint}</p>
        ) : definition.apiText ? null : (
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-citation`} className="text-sm text-ink-muted">
              {p.fieldCitation}
            </label>
            <Textarea
              id={`${id}-citation`}
              rows={2}
              aria-describedby={`${id}-citation-hint`}
              value={widget.citation}
              onChange={(event) => onChange({ citation: event.target.value })}
            />
            <p id={`${id}-citation-hint`} className="text-xs text-ink-muted">
              {p.fieldCitationHint}
            </p>
          </div>
        )}
      </PropSection>

      {/* A chart's styles, the titles of its axes, and how any other element with data is drawn. */}
      {api ? <ElementAppearance api={api} onSave={(content) => onChange({ content: { type: widget.content.type, api: { ...api, content } } as WidgetModel["content"] })} /> : null}

      {proposed ? null : <StatisticsProperties key={widget.id} widget={widget} />}

      <PropSection title={p.sectionLayout}>
        <div className="grid gap-1.5">
          <span className="text-sm text-ink-muted">{p.fieldSize}</span>
          <Segmented
            label={p.fieldSize}
            options={WIDGET_SIZES.map((size) => ({ value: size, label: p.sizes[size] }))}
            value={widget.width === undefined ? widget.size : null}
            onChange={(size) => {
              if (isWidgetSize(size)) onChange({ size });
            }}
          />
        </div>
        {/* Free width and height, on top of the three sizes. Dragging the edges does the same. */}
        <DimensionField
          id={`${id}-width`}
          label={p.fieldWidth}
          value={widgetWidth(widget)}
          min={MIN_WIDGET_WIDTH}
          max={MAX_WIDGET_WIDTH}
          describedBy={`${id}-dimensions-hint`}
          onCommit={(value) => onChange(dimensionsPatch(value, widgetHeight(widget), lowest))}
        />
        {/* A text and a figure are as high as what is in them. */}
        {fitsContent(widget) ? null : (
          <DimensionField
            id={`${id}-height`}
            label={p.fieldHeight}
            value={widgetHeight(widget)}
            min={lowest}
            max={MAX_WIDGET_HEIGHT}
            describedBy={`${id}-dimensions-hint`}
            onCommit={(value) => onChange(dimensionsPatch(widgetWidth(widget), value, lowest))}
          />
        )}
        <p id={`${id}-dimensions-hint`} className="text-xs text-ink-muted">
          {fitsContent(widget)
            ? messages.element.fieldWidthHint(MIN_WIDGET_WIDTH, MAX_WIDGET_WIDTH)
            : p.fieldDimensionsHint(MIN_WIDGET_WIDTH, MAX_WIDGET_WIDTH, lowest, MAX_WIDGET_HEIGHT)}
        </p>
      </PropSection>

      {Editor && !proposed ? (
        // "Edit content" in the format bar brings focus here for a chart's or a table's data.
        <PropSection title={p.sectionData}>
          <div id="widget-content-editor" className="grid gap-5">
            <Editor widget={widget} onChange={onChange} />
          </div>
        </PropSection>
      ) : null}
    </aside>
  );
}
