import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import { ChatScreen } from "@/development-dataworkbench/features/chat/ChatScreen";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useIsSignedIn, useSessionResolved } from "@/development-dataworkbench/state/session-store";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { PageLoading } from "@/development-dataworkbench/features/shell/PageLoading";

// UI-only guard, like the canvas: a signed-out visitor goes back to the home page.
// Reached from the Full screen button of the editor's chat window.
export default function ChatPage() {
  const router = useRouter();
  const resolved = useSessionResolved();
  const signedIn = useIsSignedIn();
  useEffect(() => {
    if (resolved && !signedIn) void router.replace(ROUTES.home);
  }, [resolved, signedIn, router]);

  return (
    <>
      <Head>
        <title>{messages.chatPage.pageTitle}</title>
      </Head>
      {signedIn ? <ChatScreen /> : <PageLoading />}
    </>
  );
}
