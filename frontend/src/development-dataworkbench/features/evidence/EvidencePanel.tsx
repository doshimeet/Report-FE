"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Check, ExternalLink, X } from "lucide-react";

import { buildEvidence } from "@/development-dataworkbench/domain/evidence";
import { elementWidget, valueGroups } from "@/development-dataworkbench/domain/statistics";
import type { WidgetModel } from "@/development-dataworkbench/domain/widget";
import { anatomyOf } from "@/development-dataworkbench/domain/widget-anatomy";
import { formatDateTime } from "@/development-dataworkbench/features/evidence/format";
import { openClaim, useLive } from "@/development-dataworkbench/live/backend";
import { useLiveEvidence } from "@/development-dataworkbench/live/LiveWidget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useEvidenceStore } from "@/development-dataworkbench/state/evidence-store";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";

const m = messages.evidence;
/** Source figures listed at a time. PROPOSED (R-35). */
const INPUTS = 12;

/** The figures of a widget by their claim: "Kenya, 2023" and the value it shows. */
function figuresOf(widget: WidgetModel): Map<string, { label: string; value: number }> {
  if (!("api" in widget.content)) return new Map();
  const { content } = widget.content.api;
  const parts = content && "elements" in content ? content.elements.map((_, at) => elementWidget(widget, at)) : [widget];
  return new Map(
    parts.flatMap((part) =>
      valueGroups(part.content).flatMap((group) =>
        group.values.flatMap((one) => (one.claim ? [[one.claim, { label: [group.name, one.label].filter(Boolean).join(", "), value: one.value }] as const] : []))
      )
    )
  );
}

/** What a calculated figure was worked out from. Each opens its own evidence (owner request 2026-12-24). */
function Inputs({ widget, result, inputs }: { widget: WidgetModel; result: string; inputs: string[] }) {
  const [most, setMost] = useState(INPUTS);
  const figures = useMemo(() => figuresOf(widget), [widget]);
  return (
    <section aria-labelledby="evidence-inputs" className="flex flex-col gap-2 border-t border-border pt-4">
      <h3 id="evidence-inputs" className="text-sm font-semibold">
        {m.inputsTitle(inputs.length)}
      </h3>
      <ul className="grid text-sm">
        {inputs.slice(0, most).map((claim) => {
          const { label, value } = figures.get(claim) ?? { label: m.unnamedInput, value: null };
          const shown = value === null ? "" : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
          return (
            <li key={claim} className="border-b border-border last:border-0">
              <button
                type="button"
                aria-label={m.openInput(label, shown)}
                onClick={() => openClaim(claim, widget.id, result)}
                className="flex w-full items-center justify-between gap-3 rounded-sm py-1.5 text-start hover:bg-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-ring"
              >
                <span>{label}</span>
                <span className="font-semibold tabular-nums">{shown}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {inputs.length > most ? (
        <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setMost(most + 50)}>
          {m.moreInputs}
        </Button>
      ) : null}
    </section>
  );
}

// Evidence panel (demo step 6): opens from a widget's badge. Radix returns focus to the badge on
// close. Mounted once, in the editor screen.
export function EvidencePanel() {
  const widgetId = useEvidenceStore((state) => state.openWidgetId);
  const close = useEvidenceStore((state) => state.close);
  const widget = useDraftStore((state) => state.widgets.find((w) => w.id === widgetId));
  // A widget the API made shows the claim behind its number. Any other shows the fixture.
  const claim = useLiveEvidence(widget);
  const claimId = useLive((state) => state.claimId);
  const from = useLive((state) => state.claimFrom);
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
        [record.inputs ? m.fieldMethod : m.fieldMethodology, record.methodology],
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
            {from && widgetId ? (
              <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => openClaim(from, widgetId)}>
                <ArrowLeft aria-hidden className="size-4" />
                {m.backToResult}
              </Button>
            ) : null}
            <p className="text-base font-semibold">{record.title || messages.widget.untitled}</p>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-success/40 px-2.5 py-1 text-xs font-semibold text-accent-foreground">
              <Check aria-hidden className="size-3.5 text-success" strokeWidth={3} />
              {record.inputs ? m.calculated : m.verified}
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
            {record.inputs && widget && claimId ? <Inputs key={claimId} widget={widget} result={claimId} inputs={record.inputs} /> : null}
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
