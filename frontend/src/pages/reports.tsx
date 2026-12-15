import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { ReportsScreen } from "@/development-dataworkbench/features/reports/ReportsScreen";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useIsSignedIn, useSessionResolved } from "@/development-dataworkbench/state/session-store";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { PageLoading } from "@/development-dataworkbench/features/shell/PageLoading";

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
      {signedIn ? <ReportsScreen /> : <PageLoading />}
    </>
  );
}
