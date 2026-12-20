import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";

import type { WidgetModel, WidgetPatch } from "@/development-dataworkbench/domain/widget";
import { cn } from "cn";

import { resolvedSectionStyle } from "@/development-dataworkbench/domain/widget-sections";
import { InlineText } from "@/development-dataworkbench/features/widget-shell/InlineText";
import {
  sectionTextClass,
  sectionTextStyle,
} from "@/development-dataworkbench/features/widget-shell/section-style";
import { overflows, widgetContentBox } from "@/development-dataworkbench/features/widget-shell/text-fit";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const fit = messages.textFit;

// In edit mode the text is typed straight into the card (owner request 2026-12-11). The text must
// fit the card (owner request 2026-12-13): typing stops at its edge and a paste keeps what fits, so
// the PDF and the files never get a scrolling box. A widget made smaller than its text says so on
// the canvas; the downloads leave the overflow out (globals.css, print copy).
export function TextWidgetBody({
  widget,
  editing = false,
  bare = false,
  onChange,
  onDone,
}: {
  widget: WidgetModel;
  editing?: boolean;
  /** Its box follows the words, so there is nothing to fit. */
  bare?: boolean;
  onChange?: (patch: WidgetPatch) => void;
  onDone?: () => void;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const [full, setFull] = useState(false);
  const body = widget.content.kind === "text" ? widget.content.body : "";

  // Measured on every size change of the box or the text. The print copy never shows the note.
  useLayoutEffect(() => {
    const node = wrapper.current;
    const box = node ? widgetContentBox(node) : null;
    if (!node || !box || node.closest("[data-print-report]")) return;
    const check = () => setOver(overflows(box));
    check();
    const observer = new ResizeObserver(check);
    observer.observe(box);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, [body, editing]);

  // The "full" note shows for a moment after typing hits the edge.
  const timer = useRef<number | undefined>(undefined);
  const onFull = useCallback(() => {
    setFull(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFull(false), 4000);
  }, []);
  useLayoutEffect(() => () => window.clearTimeout(timer.current), []);

  if (widget.content.kind !== "text") return null;
  // The body takes the content section's formatting from the format bar (owner request 2026-12-11).
  const look = resolvedSectionStyle(widget.sections, "content");
  const canType = editing && onChange !== undefined;
  const note = bare ? null : canType && full ? fit.full : over ? fit.overflow : null;
  return (
    <div ref={wrapper} className="relative h-full">
      <InlineText
        value={body}
        editing={canType}
        multiline
        fitBox={!bare}
        plain={bare}
        onFull={onFull}
        label={messages.sections.bodyLabel}
        placeholder={messages.sections.bodyLabel}
        onCommit={(next) => onChange?.({ content: { kind: "text", body: next } })}
        onDone={onDone}
        className={cn(
          "whitespace-pre-wrap",
          sectionTextClass(look),
          editing && "min-h-full",
        )}
        style={sectionTextStyle("content", look)}
      />
      {/* At the bottom of the box, over the text and out of the flow (so it never adds to the
          height it measures); said politely (R-19), with an icon and words, never colour alone (R-20). */}
      <p role="status" aria-live="polite" className="pointer-events-none absolute end-1 bottom-1">
        {note ? (
          <span
            title={over ? fit.overflowLong : undefined}
            className="inline-flex items-center gap-1 rounded-full border border-warning-icon bg-warning-bg px-2 py-0.5 text-xs font-semibold text-warning shadow-sm"
          >
            <TriangleAlert aria-hidden className="size-3.5" />
            {note}
            {over ? <span className="sr-only">. {fit.overflowLong}</span> : null}
          </span>
        ) : null}
      </p>
    </div>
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
        aria-describedby={`${id}-hint`}
        value={widget.content.body}
        onChange={(event) =>
          onChange({ content: { kind: "text", body: event.target.value } })
        }
      />
      <p id={`${id}-hint`} className="text-xs text-ink-muted">
        {messages.properties.fieldBodyHint}
      </p>
    </div>
  );
}
