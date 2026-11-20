import type { LucideIcon } from "lucide-react";

import {
  templateWidgetCount,
  type PageTemplate,
  type PageTemplateId,
} from "@/atlas/domain/page-template";
import type { WidgetKind, WidgetSize } from "@/atlas/domain/widget";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";

import { PaneSection } from "./PaneSection";

// Visible focus (R-21). `outline-none` in the shadcn base also clears the width, so the solid style
// is restated (Tailwind 4).
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Thumbnail columns: a page row is six columns, so a third is 2, a half is 3 and a full is 6.
const SPAN: Record<WidgetSize, string> = {
  third: "col-span-2",
  half: "col-span-3",
  full: "col-span-6",
};

// A mini diagram of the page, built from CSS. Each block carries the icon of its widget kind, so the
// kind is not shown by colour alone (R-20). Decorative: the visible name carries the meaning, so the
// whole diagram is aria-hidden. Tokens only (R-34).
function Diagram({
  template,
  iconFor,
}: {
  template: PageTemplate;
  iconFor: (kind: WidgetKind) => LucideIcon;
}) {
  return (
    <span
      aria-hidden="true"
      className="flex aspect-[8/7] w-full flex-col gap-1 rounded-sm border border-border bg-card p-1.5"
    >
      {template.rows.map((row, rowIndex) => (
        <span key={rowIndex} className="grid min-h-0 flex-1 grid-cols-6 gap-1">
          {row.map((slot, slotIndex) => {
            const Icon = iconFor(slot.kind);
            return (
              <span
                key={slotIndex}
                className={`${SPAN[slot.size]} flex items-center justify-center rounded-xs border border-input bg-muted text-muted-foreground`}
              >
                <Icon className="size-3.5" />
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

// Presentational (R-27). The "Page templates" section of the left pane: plain action buttons, not a
// toggle group, because applying a template is repeatable (each press adds another page). The
// accessible name of each button comes from its visible text (WCAG 2.5.3).
export function PageTemplatePanel({
  templates,
  announcement,
  iconFor,
  onApply,
  open,
  onToggle,
}: {
  templates: readonly PageTemplate[];
  /** Text for the polite live region. One new text per action (R-19). */
  announcement: string;
  iconFor: (kind: WidgetKind) => LucideIcon;
  onApply: (id: PageTemplateId) => void;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <PaneSection
      title={messages.pageTemplate.title}
      open={open}
      onToggle={onToggle}
      announcement={announcement}
    >
      <p className="text-xs text-muted-foreground">{messages.pageTemplate.hint}</p>
      <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        {templates.map((template) => (
          <li key={template.id} className="min-w-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onApply(template.id)}
              className={`h-auto w-full min-w-0 flex-col items-stretch justify-start gap-1.5 p-2 text-start whitespace-normal ${FOCUS}`}
            >
              <Diagram template={template} iconFor={iconFor} />
              <span className="block text-xs leading-tight font-medium">
                {messages.pageTemplate.names[template.id]}
              </span>
              <span className="sr-only">, </span>
              <span className="block text-xs leading-tight font-normal text-muted-foreground">
                {messages.layout.widgets(templateWidgetCount(template))}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </PaneSection>
  );
}
