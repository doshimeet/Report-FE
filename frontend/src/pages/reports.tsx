import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { ReportsScreen } from "@/atlas/features/reports/ReportsScreen";
import { messages } from "@/atlas/platform/messages";
import { useIsSignedIn, useSessionStore } from "@/atlas/state/session-store";

// UI-only guard, like the canvas: a signed-out visitor goes back to the home page.
export default function ReportsPage() {
  const router = useRouter();
  const ready = useSessionStore((state) => state.ready);
  const signedIn = useIsSignedIn();
  useEffect(() => {
    if (ready && !signedIn) void router.replace("/");
  }, [ready, signedIn, router]);

  return (
    <>
      <Head>
        <title>{messages.reports.pageTitle}</title>
      </Head>
      {signedIn ? <ReportsScreen /> : null}
    </>
  );
}
