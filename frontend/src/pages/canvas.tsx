import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { EditorScreen } from "@/atlas/features/editor/EditorScreen";
import { messages } from "@/atlas/platform/messages";
import { useIsSignedIn, useSessionStore } from "@/atlas/state/session-store";

// Pages Router entries stay thin and import from `atlas`.
export default function CanvasPage() {
  const router = useRouter();
  const ready = useSessionStore((state) => state.ready);
  const signedIn = useIsSignedIn();
  // UI-only guard: a signed-out visitor goes back to the home page. The server-side check comes
  // with the real sign-in.
  useEffect(() => {
    if (ready && !signedIn) void router.replace("/");
  }, [ready, signedIn, router]);

  return (
    <>
      <Head>
        <title>{messages.canvasPage.pageTitle}</title>
      </Head>
      {signedIn ? <EditorScreen /> : null}
    </>
  );
}
