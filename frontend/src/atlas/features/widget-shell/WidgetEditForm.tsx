import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import {
  WIDGET_SIZES,
  isWidgetSize,
  type WidgetModel,
  type WidgetPatch,
} from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The in-place edit form of one widget: every element at once (title,
// description, content, citation, size) on a local draft. Nothing reaches the draft store until Save,
// and Cancel (or Escape) throws the changes away. Only the fields that changed are sent, so a field
// edited elsewhere meanwhile (the properties panel) is not overwritten by an untouched one.
// The content editor comes from the widget's registry entry, as `renderContentEditor` (R-29).
// `nodrag nowheel nopan`: typing, selecting text and scrolling never move the canvas.
export function WidgetEditForm({
  widget,
  apiText = false,
  renderContentEditor,
  onSave,
  onCancel,
}: {
  widget: WidgetModel;
  /** The description and the citation come from the API: neither is offered. */
  apiText?: boolean;
  renderContentEditor: (
    draft: WidgetModel,
    onChange: (patch: WidgetPatch) => void
  ) => ReactNode;
  onSave: (patch: WidgetPatch) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const initial = useRef(widget);
  const [draft, setDraft] = useState(widget);
  const titleRef = useRef<HTMLInputElement>(null);
  // A proposed widget has no data yet, so its content and citation are not edited here.
  const proposed = widget.proposed === true;
  const update = (patch: WidgetPatch) => setDraft((current) => ({ ...current, ...patch }));

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  function save() {
    const start = initial.current;
    const patch: WidgetPatch = {};
    if (draft.title !== start.title) patch.title = draft.title;
    if (draft.description !== start.description) patch.description = draft.description;
    if (draft.citation !== start.citation) patch.citation = draft.citation;
    if (draft.size !== start.size) patch.size = draft.size;
    if (draft.content !== start.content) patch.content = draft.content;
    onSave(patch);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onCancel();
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      onKeyDown={handleKeyDown}
      className="nodrag nowheel nopan flex min-h-0 flex-1 flex-col gap-3"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pe-1">
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-title`}>{messages.properties.fieldTitle}</Label>
          <Input
            ref={titleRef}
            id={`${id}-title`}
            value={draft.title}
            onChange={(event) => update({ title: event.target.value })}
          />
        </div>
        {apiText ? null : (
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-description`}>{messages.properties.fieldDescription}</Label>
            <Textarea
              id={`${id}-description`}
              rows={2}
              value={draft.description}
              onChange={(event) => update({ description: event.target.value })}
            />
          </div>
        )}
        {proposed ? (
          <p className="text-sm text-muted-foreground">
            {apiText ? messages.live.proposedHint : messages.properties.proposedHint}
          </p>
        ) : (
          <>
            {renderContentEditor(draft, update)}
            {apiText ? null : (
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-citation`}>{messages.properties.fieldCitation}</Label>
                <Textarea
                  id={`${id}-citation`}
                  rows={2}
                  value={draft.citation}
                  onChange={(event) => update({ citation: event.target.value })}
                />
              </div>
            )}
          </>
        )}
        <div className="grid gap-1.5">
          <Label id={`${id}-size`}>{messages.properties.fieldSize}</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            value={draft.size}
            aria-labelledby={`${id}-size`}
            onValueChange={(value) => {
              if (isWidgetSize(value)) update({ size: value });
            }}
          >
            {WIDGET_SIZES.map((size) => (
              <ToggleGroupItem key={size} value={size} className={FOCUS}>
                {messages.properties.sizes[size]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border pt-3">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} className={FOCUS}>
          {messages.widget.cancel}
        </Button>
        <Button
          type="submit"
          size="sm"
          aria-label={messages.widget.saveChanges(widget.title || messages.widget.untitled)}
          className={FOCUS}
        >
          {messages.widget.save}
        </Button>
      </div>
    </form>
  );
}
