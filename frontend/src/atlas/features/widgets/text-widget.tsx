import { useId } from "react";

import type { WidgetModel, WidgetPatch } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function TextWidgetBody({ widget }: { widget: WidgetModel }) {
  if (widget.content.kind !== "text") return null;
  return (
    <p className="text-base whitespace-pre-wrap">{widget.content.body}</p>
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
