import { Plus } from "lucide-react";

import {
  templateWidgetCount,
  type PageTemplate,
  type PageTemplateId,
} from "@/development-dataworkbench/domain/page-template";
import type { WidgetSize } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { BlurredPreview, previewForKind } from "./BlurredPreview";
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

// The "iPhone widget" card of the canvas (PROPOSED, R-35): white, no visible border, a soft shadow and
// a 16px corner; a light tint on hover.
const CARD = "rounded-2xl border-transparent bg-card shadow-[var(--widget-shadow)] hover:bg-tint-hover";

// A mini diagram, drawn in the "iPhone widget" style of the canvas (PROPOSED, R-35): a grey page
// with white, borderless, softly shadowed tiles. A mini diagram of the page, built from CSS. Each block holds a still, blurred preview shaped like
// its widget kind (text lines, bars, a pie, dots), so the kind is not shown by colour alone (R-20).
// Decorative: the visible name carries the meaning, so the whole diagram is aria-hidden. Tokens only
// (R-34).
export function TemplateDiagram({ template }: { template: PageTemplate }) {
  return (
    <span
      aria-hidden="true"
      className="flex aspect-[8/7] w-full flex-col gap-1 rounded-lg bg-surface-2 p-1.5"
    >
      {template.rows.map((row, rowIndex) => (
        <span key={rowIndex} className="grid min-h-0 flex-1 grid-cols-6 gap-1">
          {row.map((slot, slotIndex) => (
            <span
              key={slotIndex}
              className={`${SPAN[slot.size]} relative overflow-hidden rounded-[5px] bg-card shadow-[0_2px_5px_color-mix(in_srgb,var(--navy)_10%,transparent)]`}
            >
              <BlurredPreview variant={previewForKind(slot.kind)} />
            </span>
          ))}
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
  onApply,
  onBlankPage,
  pageSelected = false,
  open,
  onToggle,
  bare = false,
}: {
  templates: readonly PageTemplate[];
  /** Text for the polite live region. One new text per action (R-19). */
  announcement: string;
  onApply: (id: PageTemplateId) => void;
  /** Add one blank page at the end. */
  onBlankPage: () => void;
  /** A page is selected, so a template goes onto it when it is empty. */
  pageSelected?: boolean;
  open: boolean;
  onToggle: () => void;
  /** Shown in the left sidebar, which names it: no heading or folding. */
  bare?: boolean;
}) {
  return (
    <PaneSection
      title={messages.pageTemplate.title}
      open={open}
      onToggle={onToggle}
      announcement={announcement}
      bare={bare}
    >
      <p className="text-xs text-muted-foreground">{messages.pageTemplate.hint}</p>
      {pageSelected ? (
        <p className="text-xs font-semibold text-primary">{messages.pageTemplate.onPageHint}</p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        onClick={onBlankPage}
        className={`h-auto w-full justify-start gap-2 p-2 text-start whitespace-normal ${CARD} ${FOCUS}`}
      >
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-input bg-surface-2 text-muted-foreground"
        >
          <Plus className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-xs leading-tight font-medium">{messages.pageTemplate.blankPage}</span>
          <span className="block text-xs leading-tight font-normal text-muted-foreground">
            {messages.pageTemplate.blankPageHint}
          </span>
        </span>
      </Button>
      <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        {templates.map((template) => (
          <li key={template.id} className="min-w-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onApply(template.id)}
              className={`h-auto w-full min-w-0 flex-col items-stretch justify-start gap-1.5 p-2 text-start whitespace-normal ${CARD} ${FOCUS}`}
            >
              <TemplateDiagram template={template} />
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
