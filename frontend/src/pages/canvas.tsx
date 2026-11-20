import Head from "next/head";

import { EditorScreen } from "@/atlas/features/editor/EditorScreen";
import { messages } from "@/atlas/platform/messages";

// Pages Router entries stay thin and import from `atlas`.
export default function CanvasPage() {
  return (
    <>
      <Head>
        <title>{messages.canvasPage.pageTitle}</title>
      </Head>
      <EditorScreen />
    </>
  );
}
