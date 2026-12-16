import { Plus } from "lucide-react";

import {
  templateWidgetCount,
  type PageTemplate,
  type PageTemplateId,
} from "@/development-dataworkbench/domain/page-template";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { PageThumbnail } from "./PageThumbnail";
import { PaneSection } from "./PaneSection";

// Visible focus (R-21). `outline-none` in the shadcn base also clears the width, so the solid style
// is restated (Tailwind 4).
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// The "iPhone widget" card of the canvas (PROPOSED, R-35): white, no visible border, a soft shadow and
// a 16px corner; a light tint on hover.
const CARD = "rounded-2xl border-transparent bg-card shadow-[var(--widget-shadow)] hover:bg-tint-hover";

/** A template as a small page of its own widgets. */
export function TemplateDiagram({ template }: { template: PageTemplate }) {
  return <PageThumbnail rows={template.rows} />;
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
