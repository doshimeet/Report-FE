import { useId, useRef } from "react";
import { ChevronRight } from "lucide-react";

import { FINDINGS, hasSections, type ReportSection } from "@/development-dataworkbench/domain/report-sections";
import { SectionChooser, sectionTitle } from "@/development-dataworkbench/features/sections/SectionChooser";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

import { ROWS, ROW_TRIGGER, RowWords } from "./DisclosureRow";
import { Segments } from "./Segments";

const s = messages.reportSections;

// Presentational (R-27). What is made of the widgets (owner request 2026-12-23): a report, with sections written
// around them, or the widgets alone on the pages. The sections are suggested, and the list to change them is
// folded away under one line that names them.
export function ReportParts({
  value,
  onChange,
  widgets,
}: {
  value: readonly ReportSection[];
  /** Null goes back to the suggested sections. */
  onChange: (next: ReportSection[] | null) => void;
  /** "3 widgets" */
  widgets: string;
}) {
  const id = useId();
  const organized = hasSections(value);
  // The sections as they were, for the way back from the widgets alone.
  const before = useRef<ReportSection[] | null>(null);
  const choose = (kind: "report" | "widgets") => {
    if ((kind === "report") === organized) return;
    if (kind === "widgets") {
      before.current = [...value];
      onChange([{ id: FINDINGS }]);
    } else onChange(before.current);
  };
  const names = value.filter((section) => section.id !== FINDINGS);
  return (
    <section aria-labelledby={`${id}-heading`} className="flex min-w-0 flex-col gap-4">
      <h2 id={`${id}-heading`} className="sr-only">
        {s.kind.heading}
      </h2>
      <div>
        <Segments
          legend={s.kind.legend}
          name="guided-kind"
          options={[
            { id: "report", label: s.kind.report, spoken: `. ${s.kind.reportMeta}` },
            { id: "widgets", label: s.kind.widgets, spoken: `. ${s.kind.widgetsMeta}` },
          ]}
          value={organized ? "report" : "widgets"}
          onChange={choose}
        />
        <p className="mt-2 text-[0.8125rem] leading-5 text-ink-muted">{organized ? s.kind.reportMeta : s.kind.widgetsMeta}</p>
      </div>
      {organized ? (
        <div className={ROWS}>
          <Collapsible>
            <CollapsibleTrigger data-sections-toggle className={ROW_TRIGGER}>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted transition-transform group-data-[state=open]:rotate-90" />
              <RowWords name={s.heading} title={s.count(names.length)} detail={names.map(sectionTitle).join(", ")} />
            </CollapsibleTrigger>
            <CollapsibleContent className="border-t border-line p-4 sm:p-5">
              <SectionChooser value={value} onChange={onChange} widgets={widgets} heading={s.heading} hint={s.guidedHint} />
            </CollapsibleContent>
          </Collapsible>
        </div>
      ) : null}
    </section>
  );
}
