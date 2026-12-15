import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { GuidedScreen } from "@/development-dataworkbench/features/guided/GuidedScreen";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useIsSignedIn, useSessionResolved } from "@/development-dataworkbench/state/session-store";
import { PageLoading } from "@/development-dataworkbench/features/shell/PageLoading";

// Pages Router entries stay thin and import from `development-dataworkbench`.
// The flow ends on the workspace, so it has the workspace's UI-only guard.
export default function GuidedPage() {
  const router = useRouter();
  const resolved = useSessionResolved();
  const signedIn = useIsSignedIn();
  useEffect(() => {
    if (resolved && !signedIn) void router.replace(ROUTES.home);
  }, [resolved, signedIn, router]);
  return (
    <>
      <Head>
        <title>{messages.guidedFlow.pageTitle}</title>
      </Head>
      {signedIn ? <GuidedScreen /> : <PageLoading />}
    </>
  );
}
