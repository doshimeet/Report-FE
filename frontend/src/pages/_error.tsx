import Head from "next/head";

import { PageMessage } from "@/development-dataworkbench/features/shell/CrashGuard";
import { messages } from "@/development-dataworkbench/platform/messages";

// What Next.js shows when a page fails outside React, or on the server.
export default function ErrorPage() {
  return (
    <>
      <Head>
        <title>{messages.crash.title}</title>
      </Head>
      <PageMessage title={messages.crash.title} body={messages.crash.body} />
    </>
  );
}
