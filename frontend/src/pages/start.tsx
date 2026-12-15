import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { StartChoiceScreen } from "@/development-dataworkbench/features/start/StartChoiceScreen";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useIsSignedIn, useSessionResolved } from "@/development-dataworkbench/state/session-store";
import { PageLoading } from "@/development-dataworkbench/features/shell/PageLoading";

// The way into the workspace (owner request 2026-12-11): Guided or Freeform. Pages Router entries
// stay thin and import from `development-dataworkbench`. Both choices lead to signed-in pages, so it has their UI-only
// guard.
export default function StartPage() {
  const router = useRouter();
  const resolved = useSessionResolved();
  const signedIn = useIsSignedIn();
  useEffect(() => {
    if (resolved && !signedIn) void router.replace(ROUTES.home);
  }, [resolved, signedIn, router]);
  return (
    <>
      <Head>
        <title>{messages.startChoice.pageTitle}</title>
      </Head>
      {signedIn ? <StartChoiceScreen /> : <PageLoading />}
    </>
  );
}
