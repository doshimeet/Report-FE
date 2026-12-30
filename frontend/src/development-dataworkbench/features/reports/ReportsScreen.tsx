import { FileCheck2, FilePen, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";

import { formatUsd } from "@/development-dataworkbench/domain/cost";
import { fieldLabelFor, PERSONAS } from "@/development-dataworkbench/domain/request";
import { reportSignature } from "@/development-dataworkbench/domain/report-signature";
import { countRun } from "@/development-dataworkbench/domain/generation";
import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { formatDateTime } from "@/development-dataworkbench/features/evidence/format";
import { AppShell } from "@/development-dataworkbench/features/shell/AppShell";
import { AppFooter } from "@/development-dataworkbench/features/shell/AppFooter";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useFinaliseStore, type FinalVersion } from "@/development-dataworkbench/state/finalise-store";
import { useGenerationStore } from "@/development-dataworkbench/state/generation-store";
import { openReport, openVersion, removeReport, useReportList } from "@/development-dataworkbench/state/reports-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { Button } from "@/components/ui/button";
import { LiveReportsList } from "./LiveReportsList";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const m = messages.reports;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

function requestLine(fields: FinalVersion["request"]): string {
  return [fieldLabelFor(PERSONAS, fields.personaId), fields.economies, fields.period]
    .filter((item) => item.trim() !== "")
    .join(" · ");
}

// In live mode the list comes from the API (LiveReportsList). Otherwise it is the reports of this
// session, reached from the sidebar: the current draft (not finalised) and
// every finalised version, newest first. Opening a version loads it onto the canvas as a draft.
export function ReportsScreen() {
  const router = useRouter();
  const widgets = useDraftStore((state) => state.widgets);
  const created = useRequestStore((state) => state.created);
  const fields = useRequestStore((state) => state.fields);
  const reportId = useRequestStore((state) => state.reportId);
  const others = useReportList().filter((report) => !report.open);
  const stages = useGenerationStore((state) => state.stages);
  const versions = useFinaliseStore((state) => state.versions);
  const ready = useFinaliseStore((state) => state.ready);

  const visible = widgets.filter((w) => !w.hidden);
  const latest = versions.length > 0 ? versions[versions.length - 1] : null;
  const matchesLatest = latest !== null && latest.signature === reportSignature(widgets, stages);
  const hasDraft = created && visible.length > 0 && !matchesLatest;
  const counts = countRun(stages, visible.map((w) => w.id));
  const running = counts.total > 0 && !counts.finished;
  const newestFirst = [...versions].reverse();

  function open(version: FinalVersion) {
    // The version is what the canvas holds already: it only has to be shown.
    if (!(matchesLatest && version === latest && version.reportId === reportId)) openVersion(version);
    void router.push(ROUTES.workspace);
  }

  return (
    <AppShell bar={<UserAvatar />}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-6 outline-none lg:p-8">
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div className="min-w-0 flex-1 basis-80">
                <h1 className="text-2xl font-bold text-ink-heading">{m.heading}</h1>
                <p className="mt-1 text-base text-ink-muted">{LIVE ? m.live.intro : m.intro}</p>
              </div>
              {/* A new report, question by question (owner request 2026-12-29: here, not in the top bar). */}
              <Button asChild variant="outline" className={`rounded-button ${FOCUS}`}>
                <Link href={ROUTES.guided}>
                  <Sparkles aria-hidden />
                  {messages.guidedFlow.eyebrow}
                </Link>
              </Button>
            </header>

            {LIVE ? (
              <LiveReportsList />
            ) : (
              <>
              <section aria-labelledby="reports-draft" className="flex flex-col gap-2">
                <h2 id="reports-draft" className="text-lg font-semibold text-ink-heading">
                  {m.draftHeading}
                </h2>
                {hasDraft ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-border bg-card p-4">
                    <FilePen aria-hidden className="size-5 shrink-0 text-ink-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink-heading">{requestLine(fields)}</p>
                      <p className="text-sm text-ink-muted">
                        {m.draftState(messages.layout.widgets(visible.length), counts.done, counts.total > 0, running)}
                      </p>
                    </div>
                    <span className="rounded-sm bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-muted">
                      {m.draftBadge}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      className={FOCUS}
                      onClick={() => void router.push(ROUTES.workspace)}
                    >
                      {m.openDraft}
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted">{m.noDraft}</p>
                )}
              </section>

              {/* The reports put aside for the open one (state/reports-store.ts). */}
              {others.length > 0 ? (
                <section aria-labelledby="reports-others" className="flex flex-col gap-2">
                  <h2 id="reports-others" className="text-lg font-semibold text-ink-heading">
                    {m.othersHeading}
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {others.map((report) => (
                      <li key={report.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-border bg-card p-4">
                        <FilePen aria-hidden className="size-5 shrink-0 text-ink-muted" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink-heading">{report.title}</p>
                          <p className="text-sm text-ink-muted">{messages.layout.widgets(report.widgetIds.length)}</p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={m.deleteLabel(report.title)}
                          className={FOCUS}
                          onClick={() => {
                            if (window.confirm(m.deleteConfirm(report.title))) removeReport(report.id);
                          }}
                        >
                          {m.delete}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={m.openLabel(report.title)}
                          className={FOCUS}
                          onClick={() => {
                            openReport(report.id);
                            void router.push(ROUTES.workspace);
                          }}
                        >
                          {m.open}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <section aria-labelledby="reports-final" className="flex flex-col gap-2">
                <h2 id="reports-final" className="text-lg font-semibold text-ink-heading">
                  {m.finalHeading}
                </h2>
                {!ready ? null : newestFirst.length === 0 ? (
                  <p className="text-sm text-ink-muted">{m.none}</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {newestFirst.map((v) => (
                      <li key={v.number} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4">
                        <FileCheck2 aria-hidden className="size-5 shrink-0 text-primary" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink-heading">
                            {m.version(v.number)} · {v.title}
                          </p>
                          <p className="text-sm text-ink-muted">
                            {m.count(v.verified, v.total)} · {formatUsd(v.costUsd)} · {formatDateTime(v.at)}
                          </p>
                        </div>
                        {v.number === latest?.number && matchesLatest ? (
                          <span className="rounded-sm bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-muted">
                            {m.current}
                          </span>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={m.openLabel(m.version(v.number))}
                          className={FOCUS}
                          onClick={() => open(v)}
                        >
                          {m.open}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-[0.8125rem] text-ink-muted">{m.replaceNote}</p>
                <p className="text-[0.8125rem] text-ink-muted">{m.sample}</p>
              </section>
              </>
            )}
          </div>
        </main>
        <AppFooter />
      </div>
    </AppShell>
  );
}
