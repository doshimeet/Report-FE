import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { PublishedScreen } from "@/atlas/features/report-studio/PublishedScreen";
import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";
import { useIsSignedIn, useSessionResolved } from "@/atlas/state/session-store";

export default function PublishedPage() {
  const router = useRouter();
  const resolved = useSessionResolved();
  const signedIn = useIsSignedIn();
  useEffect(() => {
    if (resolved && !signedIn) void router.replace(ROUTES.home);
  }, [router, resolved, signedIn]);
  const id = router.query.version;
  return <>
    <Head><title>{`Published report | ${messages.app.name}`}</title></Head>
    {signedIn && typeof id === "string" && <PublishedScreen key={id} id={id} />}
  </>;
}
