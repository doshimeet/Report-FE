import { useId } from "react";

import type { WidgetModel, WidgetPatch } from "@/atlas/domain/widget";
import { cn } from "cn";

import { resolvedSectionStyle } from "@/atlas/domain/widget-sections";
import { InlineText } from "@/atlas/features/widget-shell/InlineText";
import {
  sectionTextClass,
  sectionTextStyle,
} from "@/atlas/features/widget-shell/section-style";
import { messages } from "@/atlas/platform/messages";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// In edit mode the text is typed straight into the card (owner request 2026-12-11).
export function TextWidgetBody({
  widget,
  editing = false,
  onChange,
  onDone,
}: {
  widget: WidgetModel;
  editing?: boolean;
  onChange?: (patch: WidgetPatch) => void;
  onDone?: () => void;
}) {
  if (widget.content.kind !== "text") return null;
  // The body takes the content section's formatting from the format bar (owner request 2026-12-11).
  const look = resolvedSectionStyle(widget.sections, "content");
  return (
    <InlineText
      value={widget.content.body}
      editing={editing && onChange !== undefined}
      multiline
      label={messages.sections.bodyLabel}
      placeholder={messages.sections.bodyLabel}
      onCommit={(body) => onChange?.({ content: { kind: "text", body } })}
      onDone={onDone}
      className={cn(
        "whitespace-pre-wrap",
        sectionTextClass(look),
        editing && "min-h-full",
      )}
      style={sectionTextStyle("content", look)}
    />
  );
}

// Type-specific properties, shown below the common ones in the properties panel.
export function TextWidgetEditor({
  widget,
  onChange,
}: {
  widget: WidgetModel;
  onChange: (patch: WidgetPatch) => void;
}) {
  const id = useId();
  if (widget.content.kind !== "text") return null;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{messages.properties.fieldBody}</Label>
      <Textarea
        id={id}
        rows={5}
        value={widget.content.body}
        onChange={(event) =>
          onChange({ content: { kind: "text", body: event.target.value } })
        }
      />
    </div>
  );
}
