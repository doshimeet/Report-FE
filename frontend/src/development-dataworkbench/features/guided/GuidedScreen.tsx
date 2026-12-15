import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { AppShell } from "@/development-dataworkbench/features/shell/AppShell";
import { messages } from "@/development-dataworkbench/platform/messages";

import { GuidedFlow } from "./GuidedFlow";

// The /guided screen in the app's frame (owner request 2026-12-14: the sidebar layout; it was the
// navy band): the tracker on top and the step's card filling the rest of the column (a long step
// scrolls inside it).
const TALL = "[@media(min-height:60rem)]";

export function GuidedScreen() {
  return (
    <AppShell bar={<UserAvatar />}>
      <main id="main" className={`flex min-h-0 flex-1 justify-center px-3 py-4 sm:px-6 ${TALL}:py-8`}>
        <div className={`flex min-h-0 w-full max-w-5xl flex-col gap-3 ${TALL}:gap-6`}>
          <p className={`sr-only text-center text-xs font-bold tracking-[0.14em] text-primary uppercase ${TALL}:not-sr-only`}>
            {messages.guidedFlow.eyebrow}
          </p>
          <GuidedFlow variant="page" />
        </div>
      </main>
    </AppShell>
  );
}
