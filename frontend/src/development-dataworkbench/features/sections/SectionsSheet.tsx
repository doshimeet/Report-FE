import { useRef, useState } from "react";

import { hasSections, sectionOf, sectionsAreOlder, sectionsOf, suggestedSections, type ReportSection } from "@/development-dataworkbench/domain/report-sections";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

import { SectionChooser } from "./SectionChooser";
import { usualTitle } from "./usual-title";

const s = messages.reportSections;

function SectionsForm({
  widgets,
  economies,
  onSave,
  onClose,
}: {
  widgets: WidgetModel[];
  economies: number;
  onSave: (sections: ReportSection[], rewrite: boolean) => void;
  onClose: () => void;
}) {
  const [before] = useState(() => sectionsOf(widgets, usualTitle));
  const [older] = useState(() => sectionsAreOlder(widgets));
  const [sections, setSections] = useState(() => before ?? suggestedSections(economies));
  const [rewrite, setRewrite] = useState(older);
  const count = widgets.filter((widget) => !widget.hidden && !sectionOf(widget)).length;
  const nothing = !before && !hasSections(sections);
  return (
    <>
      <div className="-mx-6 min-h-0 flex-1 overflow-y-auto px-6 pb-1">
        <SectionChooser value={sections} onChange={setSections} widgets={messages.layout.widgets(count)} heading={s.heading} hint={s.sheetHint} />
        {before ? (
          <label className="mt-5 flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={rewrite} onChange={(event) => setRewrite(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--color-chosen)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid" />
            <span className="text-sm leading-5">
              <span className="font-semibold text-ink-heading">{s.rewrite}</span>
              <span className="mt-0.5 block text-[0.8125rem] text-ink-muted">{older ? s.older : s.rewriteHint}</span>
            </span>
          </label>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        {nothing ? <p className="me-auto text-[0.8125rem] text-ink-muted">{s.chooseOne}</p> : null}
        <Button type="button" variant="ghost" onClick={onClose}>
          {s.cancel}
        </Button>
        <Button type="button" aria-disabled={nothing} className="aria-disabled:opacity-50" onClick={() => !nothing && onSave(sections, rewrite)}>
          {before ? s.save : s.organize}
        </Button>
      </div>
    </>
  );
}

// Presentational (R-27). The structure of the report on the canvas (owner request 2026-12-22): turns widgets added one
// by one into a document, and changes the sections of one that has them. Radix gives the focus trap and Escape (R-21).
export function SectionsSheet({
  open,
  onOpenChange,
  widgets,
  economies,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  widgets: WidgetModel[];
  economies: number;
  onSave: (sections: ReportSection[], rewrite: boolean) => void;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="center"
        aria-describedby={undefined}
        className="flex max-h-[calc(100dvh-3rem)] w-[min(44rem,calc(100vw-2rem))] flex-col gap-4 p-6"
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current?.isConnected) opener.current.focus();
        }}
      >
        <SheetTitle className="pe-8 text-2xl leading-8 font-bold">{s.sheetTitle}</SheetTitle>
        <SectionsForm
          widgets={widgets}
          economies={economies}
          onClose={() => onOpenChange(false)}
          onSave={(sections, rewrite) => {
            onOpenChange(false);
            onSave(sections, rewrite);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}
