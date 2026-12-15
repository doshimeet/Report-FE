import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { ReportsScreen } from "@/atlas/features/reports/ReportsScreen";
import { ReportLibrary } from "@/atlas/features/report-studio/ReportLibrary";
import { LIVE } from "@/atlas/live/mode";
import { messages } from "@/atlas/platform/messages";
import { useIsSignedIn, useSessionResolved } from "@/atlas/state/session-store";
import { ROUTES } from "@/atlas/platform/routes";

// UI-only guard, like the canvas: a signed-out visitor goes back to the home page.
export default function ReportsPage() {
  const router = useRouter();
  const resolved = useSessionResolved();
  const signedIn = useIsSignedIn();
  useEffect(() => {
    if (resolved && !signedIn) void router.replace(ROUTES.home);
  }, [resolved, signedIn, router]);

  return (
    <>
      <Head>
        <title>{messages.reports.pageTitle}</title>
      </Head>
      {signedIn ? (LIVE ? <ReportLibrary /> : <ReportsScreen />) : null}
    </>
  );
}
