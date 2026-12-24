import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { AppShell } from "@/development-dataworkbench/features/shell/AppShell";
import { CrashGuard } from "@/development-dataworkbench/features/shell/CrashGuard";
import { messages } from "@/development-dataworkbench/platform/messages";

import { GuidedFlow } from "./GuidedFlow";

// The /guided screen in the app's frame (owner request 2026-12-14: the sidebar layout). The
// cards sit on the page and a step longer than the screen scrolls the page, never the card (owner
// request 2026-12-15).
export function GuidedScreen() {
  return (
    <AppShell bar={<UserAvatar />}>
      <main id="main" className="relative min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-6xl">
          <p className="sr-only">{messages.guidedFlow.eyebrow}</p>
          <CrashGuard>
            <GuidedFlow variant="page" />
          </CrashGuard>
        </div>
      </main>
    </AppShell>
  );
}
