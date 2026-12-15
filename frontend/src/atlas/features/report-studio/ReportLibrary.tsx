import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, Plus } from "lucide-react";

import { publishedReportPath, reportEditorPath, ROUTES } from "@/atlas/platform/routes";
import { loadReports, loadVersions, reportError, type ReportListRow } from "@/atlas/services/report-document";

import { StudioBrand, StudioButton } from "./StudioChrome";
import styles from "./studio.module.css";

function ReportRow({ item }: { item: ReportListRow }) {
  const [published, setPublished] = useState<string | null>(null);
  useEffect(() => {
    if (item.status !== "finalised") return;
    let active = true;
    void loadVersions(item.id).then((versions) => {
      const last = versions.filter(({ event }) => event === "finalised" || event === "refreshed").at(-1);
      if (active && last) setPublished(last.id);
    }, () => {});
    return () => { active = false; };
  }, [item.id, item.status]);
  const label = { intake: "Intake", planning: "Planning", outline: "Outline", generating: "Generating", draft: "Draft", finalised: "Published" }[item.status];
  const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(item.updated_at));
  return <li>
    <Link className={styles.reportRow} href={published ? publishedReportPath(published) : reportEditorPath(item.id)}>
      <span className={styles.documentIcon}><FileText size={17} /></span>
      <strong>{item.title}</strong><span className={styles.reportStatus}>{label}</span>
      <span className={styles.reportDate}>{date}</span><ArrowRight size={16} />
    </Link>
  </li>;
}

export function ReportLibrary() {
  const [items, setItems] = useState<ReportListRow[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void loadReports(abort.signal).then((value) => setItems(value), (cause) => {
      if (!abort.signal.aborted) setError(reportError(cause, "Reports could not load."));
    });
    return () => abort.abort();
  }, [attempt]);
  return <div className={styles.studio}><StudioBrand />
    <main id="main" className={styles.reportList}>
      <header><div><h1>My reports</h1><p>Open an outline, draft, or published report.</p></div>
        <Link className={`${styles.button} ${styles.primary}`} href={ROUTES.guided}><Plus size={16} />New report</Link>
      </header>
      {error ? <div className={styles.error} role="alert">{error}
        <StudioButton onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</StudioButton></div> :
        !items ? <p className={styles.running} role="status">Loading reports…</p> :
          items.length ? <ul>{items.map((item) => <ReportRow key={item.id} item={item} />)}</ul> :
            <div className={styles.emptyPage}><FileText size={28} /><h2>No reports yet</h2><p>Select New report to create an outline.</p></div>}
    </main>
  </div>;
}
