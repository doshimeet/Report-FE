import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { JourneyScreen } from "@/atlas/features/journey/JourneyScreen";
import { messages } from "@/atlas/platform/messages";
import { useIsSignedIn, useSessionResolved } from "@/atlas/state/session-store";
import { ROUTES } from "@/atlas/platform/routes";

// The "Get started" journey. UI-only guard, like the canvas: a signed-out visitor goes home.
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
        <title>{messages.journey.pageTitle}</title>
      </Head>
      {signedIn ? <JourneyScreen /> : null}
    </>
  );
}
