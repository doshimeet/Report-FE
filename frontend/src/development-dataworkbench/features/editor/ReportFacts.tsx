import { RectangleHorizontal, RectangleVertical } from "lucide-react";

import {
  PAGE_ORIENTATIONS,
  isPageOrientation,
  type LayoutMode,
  type PageOrientation,
} from "@/development-dataworkbench/domain/layout";
import { messages } from "@/development-dataworkbench/platform/messages";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The report's facts in a page's properties (owner request
// 2026-12-10, after a bar under the header and then chips on the canvas): the live count of pages
// and widgets, and the page orientation, which shows only in the report modes (freeform has no
// pages). The editor keeps the polite announcer outside the panel, so a change is still announced
// while the panel is closed (R-19).
export function ReportFacts({
  mode,
  status,
  orientation,
  onOrientationChange,
}: {
  mode: LayoutMode;
  /** "3 pages, 10 widgets" (or just the widget count in freeform). */
  status: string;
  /** How the pages are turned. */
  orientation: PageOrientation;
  onOrientationChange: (orientation: PageOrientation) => void;
}) {
  return (
    <section aria-labelledby="report-facts-title" className="flex flex-col gap-3">
      <h3 id="report-facts-title" className="text-[11px] font-bold tracking-[0.12em] text-primary uppercase">
        {messages.layout.toolbarLabel}
      </h3>
      <p className="inline-flex items-center gap-2 text-sm text-ink">
        <span aria-hidden className="size-2 rounded-full bg-primary" />
        {status}
      </p>
      {mode !== "freeform" ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold text-ink-muted">{messages.editorShell.orientationLabel}</p>
          <ToggleGroup
            type="single"
            spacing={0}
            value={orientation}
            aria-label={messages.editorShell.orientationLabel}
            // An empty value (clicking the active item) must not deselect: ignore it.
            onValueChange={(value) => {
              if (isPageOrientation(value)) onOrientationChange(value);
            }}
            className="grid w-full grid-cols-2 rounded-full bg-muted p-1"
          >
            {PAGE_ORIENTATIONS.map((item) => {
              const Icon = item === "landscape" ? RectangleHorizontal : RectangleVertical;
              return (
                <ToggleGroupItem
                  key={item}
                  value={item}
                  className={`h-8 gap-1.5 rounded-full px-3 text-xs font-medium text-ink-muted hover:bg-transparent hover:text-ink data-[state=on]:bg-chosen data-[state=on]:font-bold data-[state=on]:text-white data-[state=on]:shadow-sm ${FOCUS}`}
                >
                  <Icon aria-hidden className="size-4" />
                  {messages.editorShell.orientations[item]}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>
      ) : null}
    </section>
  );
}
