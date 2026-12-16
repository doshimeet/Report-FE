import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { ArrowLeft, ArrowUpRight, Check, Copy, RefreshCw } from "lucide-react";

import { publishedReportPath, ROUTES } from "@/atlas/platform/routes";
import {
  loadPublished, loadVersions, refreshPublished, reportError, waitForJob, type PublishedReport,
} from "@/atlas/services/report-document";
import type { ApiVersion } from "@/atlas/services/types";

import { DocumentPages } from "./DocumentPages";
import { layoutOf } from "./layout";
import { OpenReportCanvas } from "./OpenReportCanvas";
import { ReportOutline } from "./ReportOutline";
import { StudioBrand, StudioButton } from "./StudioChrome";
import styles from "./studio.module.css";

function publishedDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(date) : "";
}

export function PublishedScreen({ id }: { id: string }) {
  const router = useRouter();
  const [version, setVersion] = useState<PublishedReport | null>(null);
  const [history, setHistory] = useState<ApiVersion[]>([]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [copied, setCopied] = useState(false);
  const [focus, setFocus] = useState<{ id: string; revision: number } | null>(null);
  const [refresh, setRefresh] = useState<"confirm" | "running" | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    loadPublished(id, abort.signal).then(
      (value) => {
        if (abort.signal.aborted) return;
        setVersion(value);
        void loadVersions(value.report.id).then((items) => {
          if (!abort.signal.aborted) setHistory(items.filter(({ event }) => event === "finalised" || event === "refreshed"));
        }, () => {});
      },
      (cause) => { if (!abort.signal.aborted) setError(reportError(cause, "The published version could not load.")); },
    );
    return () => abort.abort();
  }, [id, attempt]);

  async function publishRefresh() {
    setRefresh("running");
    setError("");
    try {
      const accepted = await refreshPublished(id);
      const job = await waitForJob(accepted.job_id);
      if (!job.published_version_id) throw new Error("The refresh did not return a published version.");
      await router.push(publishedReportPath(job.published_version_id));
    } catch (cause) {
      setError(reportError(cause, "The data refresh could not finish. Try again."));
    } finally {
      setRefresh(null);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setError("The browser could not copy the link. Copy it from the address bar.");
    }
  }

  if (!version) return <div className={styles.studio}><StudioBrand /><main id="main" className={styles.emptyPage}>
    <h1>Published report</h1>
    {error ? <><p role="alert">{error}</p><StudioButton onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</StudioButton></> :
      <p className={styles.running} role="status">Loading saved report…</p>}
  </main></div>;

  const { report } = version;
  const layout = layoutOf(report);
  const documentMode = layout.outputLayout === "document";
  const widgets = new Map(report.pages.flatMap(({ widgets }) => widgets.map((widget) => [widget.id, widget] as const)));
  return <div className={styles.studio}>
    <StudioBrand />
    <main id="main" className={styles.reader}>
      <div className={styles.readerHeading}>
        <Link className={styles.backLink} href={ROUTES.reports}><ArrowLeft size={16} />My reports</Link>
        <div className={styles.readerActions}>
          <StudioButton icon={copied ? Check : Copy} onClick={() => void copyLink()}>{copied ? "Link copied" : "Copy link"}</StudioButton>
          {version.can_refresh && <StudioButton primary icon={RefreshCw} disabled={refresh === "running"} onClick={() => setRefresh("confirm")}>Refresh data</StudioButton>}
        </div>
        <h1>{report.title}</h1>
        <p>Version {version.number} · Published {publishedDate(version.created_at)}</p>
        {history.length > 1 && <details className={styles.versionLinks}><summary>Version history</summary>
          <ul>{[...history].reverse().map(({ id, number }) => <li key={id}>
            {id === version.id ? <span aria-current="page">Version {number} · Current view</span> :
              <Link href={publishedReportPath(id)}>Version {number}<ArrowUpRight size={13} /></Link>}
          </li>)}</ul></details>}
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {refresh && <div className={styles.publishPrompt} role={refresh === "running" ? "status" : undefined}>
        {refresh === "confirm" ? <><span>Run the saved Data360 queries and publish a new version?</span>
          <StudioButton onClick={() => setRefresh(null)}>Cancel</StudioButton>
          <StudioButton primary onClick={() => void publishRefresh()}>Refresh and publish</StudioButton></> :
          <span className={styles.running}>Refreshing data and saving a new version…</span>}
      </div>}
      {documentMode ? <DocumentPages layout={layout} widgets={widgets} claims={report.claims} /> : <div className={styles.publishedCanvas}>
        <aside aria-label="Published report outline" className={styles.sidebar}>
          <ReportOutline layout={layout} widgets={new Map([...widgets].filter(([, widget]) => widget.state !== "hidden"))}
            selected={focus ? [focus.id] : []}
            onSelect={(id) => setFocus((last) => ({ id, revision: (last?.revision ?? 0) + 1 }))} />
        </aside>
        <OpenReportCanvas report={report} layout={layout} widgets={widgets} sources={version.sources}
          focus={focus} selectedView={focus?.id} />
      </div>}
    </main>
  </div>;
}
