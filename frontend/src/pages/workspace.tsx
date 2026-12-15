import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { EditorScreen } from "@/atlas/features/editor/EditorScreen";
import { WorkspaceEntry } from "@/atlas/features/report-studio/WorkspaceEntry";
import { ReportEditor } from "@/atlas/features/report-studio/ReportEditor";
import { LIVE } from "@/atlas/live/mode";
import { messages } from "@/atlas/platform/messages";
import { useIsSignedIn, useSessionResolved } from "@/atlas/state/session-store";
import { ROUTES } from "@/atlas/platform/routes";

// The workspace: the report canvas editor (ROUTES.workspace; /canvas redirects here). Pages Router
// entries stay thin and import from `atlas`.
export default function WorkspacePage() {
  const router = useRouter();
  const resolved = useSessionResolved();
  const signedIn = useIsSignedIn();
  // UI-only guard: a signed-out visitor goes back to the home page. The server-side check comes
  // with the real sign-in.
  useEffect(() => {
    if (resolved && !signedIn) void router.replace(ROUTES.home);
  }, [resolved, signedIn, router]);

  const report = router.query.report;
  return (
    <>
      <Head>
        <title>{messages.canvasPage.pageTitle}</title>
      </Head>
      {signedIn && router.isReady && (typeof report === "string" ? <ReportEditor key={report} id={report} /> :
        LIVE ? <WorkspaceEntry /> : <EditorScreen />)}
    </>
  );
}
