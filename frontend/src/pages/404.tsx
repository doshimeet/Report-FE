import Head from "next/head";

import { PageMessage } from "@/development-dataworkbench/features/shell/CrashGuard";
import { messages } from "@/development-dataworkbench/platform/messages";

export default function NotFoundPage() {
  return (
    <>
      <Head>
        <title>{messages.crash.missingTitle}</title>
      </Head>
      <PageMessage title={messages.crash.missingTitle} body={messages.crash.missingBody} />
    </>
  );
}
