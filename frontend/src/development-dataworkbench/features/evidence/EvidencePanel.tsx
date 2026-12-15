"use client";

import { Check, ExternalLink, X } from "lucide-react";

import { buildEvidence } from "@/development-dataworkbench/domain/evidence";
import { anatomyOf } from "@/development-dataworkbench/domain/widget-anatomy";
import { formatDateTime } from "@/development-dataworkbench/features/evidence/format";
import { useLiveEvidence } from "@/development-dataworkbench/live/LiveWidget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useEvidenceStore } from "@/development-dataworkbench/state/evidence-store";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";

const m = messages.evidence;

// Evidence panel (demo step 6): opens from a widget's badge. Radix returns focus to the badge on
// close. Mounted once, in the editor screen.
export function EvidencePanel() {
  const widgetId = useEvidenceStore((state) => state.openWidgetId);
  const close = useEvidenceStore((state) => state.close);
  const widget = useDraftStore((state) => state.widgets.find((w) => w.id === widgetId));
  // A widget the API made shows the claim behind its number. Any other shows the fixture.
  const claim = useLiveEvidence(widget);
  const record = claim !== undefined ? claim : widget ? buildEvidence(widget) : null;

  const rows: [string, string][] = record
    ? [
        [m.fieldValue, record.value],
        [m.fieldUnit, record.unit],
        [m.fieldIndicator, record.indicator],
        [m.fieldEconomy, record.economy],
        [m.fieldPeriod, record.period],
        [m.fieldSource, record.source],
        [m.fieldRetrieved, formatDateTime(record.retrievedAt)],
        [m.fieldMethodology, record.methodology],
      ]
    : [];

  // Who made the widget and how fresh it is (design 6.3). Fields the server has not sent say so.
  const anatomy = widget ? anatomyOf(widget) : null;
  const provenance: [string, string][] = anatomy
    ? [
        [m.fieldAuthorship, m.authorship[anatomy.authorship]],
        [
          m.fieldCreatedBy,
          anatomy.createdBy
            ? m.createdBy(anatomy.createdBy.name, anatomy.createdAt ? formatDateTime(anatomy.createdAt) : "")
            : m.unknownPerson,
        ],
        [m.fieldVerifiedBy, anatomy.verifiedBy?.name ?? m.notReviewed],
        [
          m.fieldRefreshed,
          anatomy.lastRefreshedAt ? formatDateTime(anatomy.lastRefreshedAt) : m.notRefreshed,
        ],
        // A short form of the id: enough to tell versions apart.
        [m.fieldVersion, anatomy.versionId ? anatomy.versionId.slice(0, 8) : m.noVersion],
      ]
    : [];

  return (
    <Sheet open={record !== null} onOpenChange={(next) => !next && close()}>
      <SheetContent side="end" aria-describedby={undefined}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <SheetTitle>{m.title}</SheetTitle>
          <SheetClose asChild>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-sm hover:bg-surface-2"
            >
              <X aria-hidden className="size-5" />
              <span className="sr-only">{m.close}</span>
            </button>
          </SheetClose>
        </div>
        {record ? (
          <div className="flex flex-col gap-4">
            <p className="text-base font-semibold">{record.title || messages.widget.untitled}</p>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-success/40 px-2.5 py-1 text-xs font-semibold text-accent-foreground">
              <Check aria-hidden className="size-3.5 text-success" strokeWidth={3} />
              {m.verified}
            </span>
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="font-medium text-muted-foreground uppercase">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
              <div className="contents">
                <dt className="font-medium text-muted-foreground uppercase">{m.fieldLink}</dt>
                <dd className="font-medium break-all">
                  <a
                    href={record.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={m.linkLabel(record.title || messages.widget.untitled)}
                    className="inline-flex items-start gap-1 rounded-sm text-primary underline-offset-2 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {record.url}
                    <ExternalLink aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  </a>
                </dd>
              </div>
            </dl>
            {record.isFixture ? <p className="text-xs text-muted-foreground">{m.fixtureNote}</p> : null}
            {provenance.length > 0 ? (
              <section aria-labelledby="evidence-provenance" className="flex flex-col gap-2 border-t border-border pt-4">
                <h3 id="evidence-provenance" className="text-sm font-semibold">
                  {m.provenanceTitle}
                </h3>
                <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
                  {provenance.map(([label, value]) => (
                    <div key={label} className="contents">
                      <dt className="font-medium text-muted-foreground uppercase">{label}</dt>
                      <dd className="font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>
                {anatomy?.versionId ? <p className="text-xs text-muted-foreground">{m.versionNote}</p> : null}
              </section>
            ) : null}
            <p className="text-xs text-muted-foreground">{m.meaning}</p>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
