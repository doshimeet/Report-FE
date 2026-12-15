import { useId, useState } from "react";
import { Plus } from "lucide-react";

import {
  MAX_WIDGET_HEIGHT,
  MAX_WIDGET_WIDTH,
  MIN_WIDGET_HEIGHT,
  MIN_WIDGET_WIDTH,
  WIDGET_SIZES,
  dimensionsPatch,
  isWidgetSize,
  widgetHeight,
  widgetWidth,
  type WidgetModel,
  type WidgetPatch,
} from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { getWidgetDefinition } from "@/atlas/registries/widget-registry";
import { isGroup, studioOf } from "@/atlas/domain/studio-widget";
import { moveToSection, useLive } from "@/atlas/live/backend";
import { useDraftStore } from "@/atlas/state/draft-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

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
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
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
    </div>
  );
}

function WidgetSectionPicker({ widget }: { widget: WidgetModel }) {
  const widgets = useDraftStore((state) => state.widgets);
  const status = useLive((state) => state.report?.status);
  const busy = useLive((state) => state.busy);
  const content = studioOf(widget);
  if ((status !== "outline" && status !== "draft") || isGroup(content) || content?.kind === "page-break") return null;
  const sections = widgets.filter((item) => !item.hidden && studioOf(item)?.kind === "container");
  const current = sections.find((item) => studioOf(item)?.targets?.includes(widget.id));
  if (!sections.length) return null;
  return <label className="grid gap-1.5 text-sm font-medium">Report section
    <select className="h-9 rounded-md border border-input bg-card px-2" value={current?.id ?? ""} disabled={busy}
      onChange={(event) => { if (event.target.value) void moveToSection(widget.id, event.target.value === "new" ? null : event.target.value); }}>
      {!current ? <option value="">Outside a section</option> : null}
      {sections.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      {current ? <option value="new">Move into a new section</option> : null}
    </select>
  </label>;
}

// Common properties first (title, description, citation, size), then
// whatever the widget type adds through its registry entry (R-29).
export function PropertiesPanel({
  widget,
  onChange,
  onAddHere,
  sections,
}: {
  widget: WidgetModel | null;
  onChange: (patch: WidgetPatch) => void;
  onAddHere?: () => void;
  /** The section list (order, move, delete). Absent: no list. */
  sections?: SectionHandlers;
}) {
  const id = useId();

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

  const definition = getWidgetDefinition(widget.content.kind);
  const Editor = definition.Editor;
  // A proposed widget has no data yet: title, description and size only.
  const proposed = widget.proposed === true;

  return (
    <aside className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      <div>
        <h2 className="text-xl font-semibold">{messages.properties.title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {messages.properties.typeLabel(definition.label)}
        </p>
      </div>

      {onAddHere ? <Button type="button" onClick={onAddHere}>
        <Plus aria-hidden />
        {messages.pageContext.addInSection}
      </Button> : null}

      {sections ? <SectionList widget={widget} handlers={sections} /> : null}

      <WidgetSectionPicker widget={widget} />

      <div className="grid gap-2">
        <Label htmlFor={`${id}-title`}>{messages.properties.fieldTitle}</Label>
        <Input
          id={`${id}-title`}
          value={widget.title}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </div>

      {definition.apiText ? null : (
        <div className="grid gap-2">
          <Label htmlFor={`${id}-description`}>
            {messages.properties.fieldDescription}
          </Label>
          <Textarea
            id={`${id}-description`}
            rows={3}
            value={widget.description}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        </div>
      )}

      {proposed ? (
        <p className="text-sm text-muted-foreground">
          {definition.apiText ? messages.live.proposedHint : messages.properties.proposedHint}
        </p>
      ) : definition.apiText ? null : (
        <div className="grid gap-2">
          <Label htmlFor={`${id}-citation`}>
            {messages.properties.fieldCitation}
          </Label>
          <Textarea
            id={`${id}-citation`}
            rows={2}
            aria-describedby={`${id}-citation-hint`}
            value={widget.citation}
            onChange={(event) => onChange({ citation: event.target.value })}
          />
          <p id={`${id}-citation-hint`} className="text-xs text-muted-foreground">
            {messages.properties.fieldCitationHint}
          </p>
        </div>
      )}

      <div className="grid gap-2">
        <Label id={`${id}-size`}>{messages.properties.fieldSize}</Label>
        <ToggleGroup
          type="single"
          variant="outline"
          value={widget.size}
          aria-labelledby={`${id}-size`}
          onValueChange={(value) => {
            // Clicking the active option reports an empty value. Keep the current size.
            if (isWidgetSize(value)) onChange({ size: value });
          }}
        >
          {WIDGET_SIZES.map((size) => (
            <ToggleGroupItem key={size} value={size}>
              {messages.properties.sizes[size]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="text-xs text-muted-foreground">
          {messages.properties.fieldSizeHint}
        </p>
      </div>

      {/* Free width and height, on top of the three sizes. Dragging the edges does the same. */}
      <div className="grid grid-cols-2 gap-3">
        <DimensionField
          id={`${id}-width`}
          label={messages.properties.fieldWidth}
          value={widgetWidth(widget)}
          min={MIN_WIDGET_WIDTH}
          max={MAX_WIDGET_WIDTH}
          describedBy={`${id}-dimensions-hint`}
          onCommit={(value) => onChange(dimensionsPatch(value, widgetHeight(widget)))}
        />
        <DimensionField
          id={`${id}-height`}
          label={messages.properties.fieldHeight}
          value={widgetHeight(widget)}
          min={MIN_WIDGET_HEIGHT}
          max={MAX_WIDGET_HEIGHT}
          describedBy={`${id}-dimensions-hint`}
          onCommit={(value) => onChange(dimensionsPatch(widgetWidth(widget), value))}
        />
        <p id={`${id}-dimensions-hint`} className="col-span-2 -mt-1 text-xs text-muted-foreground">
          {messages.properties.fieldDimensionsHint(
            MIN_WIDGET_WIDTH,
            MAX_WIDGET_WIDTH,
            MIN_WIDGET_HEIGHT,
            MAX_WIDGET_HEIGHT
          )}
        </p>
      </div>

      {widget.placement ? (
        <div className="grid gap-2">
          <p className="text-xs text-muted-foreground">{messages.properties.placedHint}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange({ placement: undefined })}
          >
            {messages.properties.resetPlacement}
          </Button>
        </div>
      ) : null}

      {Editor && !proposed ? (
        // "Edit content" in the format bar brings focus here for a chart's or a table's data.
        <div id="widget-content-editor" className="grid gap-5">
          <Editor widget={widget} onChange={onChange} />
        </div>
      ) : null}
    </aside>
  );
}
