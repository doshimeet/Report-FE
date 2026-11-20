import { useId } from "react";

import {
  WIDGET_SIZES,
  isWidgetSize,
  type WidgetModel,
  type WidgetPatch,
} from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { getWidgetDefinition } from "@/atlas/registries/widget-registry";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// Presentational (R-27). Common properties first (title, description, citation, size), then
// whatever the widget type adds through its registry entry (R-29).
export function PropertiesPanel({
  widget,
  onChange,
}: {
  widget: WidgetModel | null;
  onChange: (patch: WidgetPatch) => void;
}) {
  const id = useId();

  if (!widget) {
    return (
      <aside className="flex flex-col gap-2 border-s border-border bg-card p-4">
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

  return (
    <aside className="flex flex-col gap-5 overflow-y-auto border-s border-border bg-card p-4">
      <div>
        <h2 className="text-xl font-semibold">{messages.properties.title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {messages.properties.typeLabel(definition.label)}
        </p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`${id}-title`}>{messages.properties.fieldTitle}</Label>
        <Input
          id={`${id}-title`}
          value={widget.title}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </div>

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

      {Editor ? <Editor widget={widget} onChange={onChange} /> : null}
    </aside>
  );
}
