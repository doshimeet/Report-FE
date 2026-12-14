import { FileCheck2, FilePen } from "lucide-react";
import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";

import { formatDateTime } from "@/atlas/features/evidence/format";
import { closeReport, openReport } from "@/atlas/live/backend";
import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";
import { deleteReport, listReports, openVersion } from "@/atlas/services";
import type { ReportListItem } from "@/atlas/services/types";
import { Button } from "@/components/ui/button";

const m = messages.reports;
const t = m.live;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

type Load = "loading" | "ready" | "failed";

// The reports the API keeps for the signed-in person (D1), in live mode. Nothing here is held in the
// browser: Open puts the report on the canvas (C1), Open version makes a new draft from a finalised
// version (D4), and Delete removes the report (D5).
export function LiveReportsList() {
  const router = useRouter();
  const [items, setItems] = useState<ReportListItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Reads one page and adds it to the list (the first page replaces it). Load starts as "loading".
  const read = useCallback((after?: string) => {
    let current = true;
    listReports(after).then(
      (page) => {
        if (!current) return;
        setItems((items) => (after ? [...items, ...page.items] : page.items));
        setCursor(page.nextCursor);
        setLoad("ready");
      },
      () => {
        if (current) setLoad("failed");
      }
    );
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => read(), [read]);

  const fetchPage = (after?: string) => {
    setLoad("loading");
    read(after);
  };

  async function run(id: string, action: () => Promise<boolean | void>) {
    if (busyId) return;
    setBusyId(id);
    setNotice(null);
    try {
      const ok = await action();
      if (ok === false) setNotice(t.actionFailed);
    } catch {
      setNotice(t.actionFailed);
    } finally {
      setBusyId(null);
    }
  }

  const open = (report: ReportListItem) =>
    run(report.id, async () => {
      const ok = await openReport(report.id);
      if (ok) await router.push(ROUTES.workspace);
      return ok;
    });

  const openLatest = (report: ReportListItem, versionId: string) =>
    run(report.id, async () => {
      const { reportId } = await openVersion(versionId);
      const ok = await openReport(reportId);
      if (ok) await router.push(ROUTES.workspace);
      return ok;
    });

  const remove = (report: ReportListItem) => {
    if (!window.confirm(m.deleteConfirm(report.title))) return;
    void run(report.id, async () => {
      await deleteReport(report.id);
      await closeReport(report.id);
      setItems((current) => current.filter((item) => item.id !== report.id));
    });
  };

  return (
    <section aria-labelledby="reports-live" aria-busy={load === "loading"} className="flex flex-col gap-2">
      <h2 id="reports-live" className="text-lg font-semibold text-ink-heading">
        {t.heading}
      </h2>
      {notice ? (
        <p role="alert" className="text-sm text-destructive">
          {notice}
        </p>
      ) : null}

      {items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((report) => {
            const version = report.latestVersion;
            const busy = busyId === report.id;
            return (
              <li
                key={report.id}
                className={`flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4 ${report.hasUnfinalisedChanges ? "border-dashed border-border" : "border-border"}`}
              >
                {report.hasUnfinalisedChanges ? (
                  <FilePen aria-hidden className="size-5 shrink-0 text-ink-muted" />
                ) : (
                  <FileCheck2 aria-hidden className="size-5 shrink-0 text-primary" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink-heading">{report.title}</p>
                  <p className="text-sm text-ink-muted">
                    {version ? t.latest(version.number, version.claimsVerified, version.claimsTotal) : t.noVersion}
                    {" · "}
                    {t.updated(formatDateTime(report.updatedAt))}
                  </p>
                </div>
                {report.hasUnfinalisedChanges ? (
                  <span className="rounded-sm bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-muted">{t.draft}</span>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  aria-label={m.deleteLabel(report.title)}
                  className={FOCUS}
                  onClick={() => remove(report)}
                >
                  {m.delete}
                </Button>
                {version ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    aria-label={t.openVersionLabel(version.number, report.title)}
                    className={FOCUS}
                    onClick={() => void openLatest(report, version.id)}
                  >
                    {t.openVersion(version.number)}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  aria-label={m.openLabel(report.title)}
                  className={FOCUS}
                  onClick={() => void open(report)}
                >
                  {m.open}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {load === "loading" ? (
        <p role="status" className="text-sm text-ink-muted">
          {t.loading}
        </p>
      ) : load === "failed" ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-ink-muted">{t.loadFailed}</p>
          <Button type="button" size="sm" variant="outline" className={FOCUS} onClick={() => void fetchPage(cursor ?? undefined)}>
            {t.retry}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-ink-muted">{t.none}</p>
      ) : cursor ? (
        <Button type="button" size="sm" variant="outline" className={`self-start ${FOCUS}`} onClick={() => void fetchPage(cursor)}>
          {t.more}
        </Button>
      ) : null}

      {items.some((report) => report.latestVersion) ? <p className="text-[0.8125rem] text-ink-muted">{t.versionNote}</p> : null}
    </section>
  );
}
