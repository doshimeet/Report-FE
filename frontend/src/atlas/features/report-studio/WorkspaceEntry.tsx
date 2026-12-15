import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";

import { reportEditorPath, ROUTES } from "@/atlas/platform/routes";
import { loadReports, reportError } from "@/atlas/services/report-document";
import { StudioBrand, StudioButton } from "./StudioChrome";
import styles from "./studio.module.css";

export function WorkspaceEntry() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [empty, setEmpty] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    const last = sessionStorage.getItem("knowledge-engine-active-report");
    void loadReports(abort.signal).then((reports) => {
      if (abort.signal.aborted) return;
      const drafts = reports.filter(({ status }) => status !== "finalised");
      const report = drafts.find(({ id }) => id === last) ?? drafts[0];
      if (report) void router.replace(reportEditorPath(report.id));
      else setEmpty(true);
    }, (cause) => {
      if (!abort.signal.aborted) setError(reportError(cause, "The canvas could not load."));
    });
    return () => abort.abort();
  }, [attempt, router]);
  return <div className={styles.studio}><StudioBrand />
    <main className={styles.emptyPage} id="main">
      <h1>Report canvas</h1>
      {error ? <><p role="alert">{error}</p><StudioButton onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</StudioButton></> :
        empty ? <><p>Create an outline to start a canvas.</p><Link className={`${styles.button} ${styles.primary}`} href={ROUTES.guided}>New report</Link></> :
          <p className={styles.running} role="status">Opening canvas…</p>}
    </main>
  </div>;
}
