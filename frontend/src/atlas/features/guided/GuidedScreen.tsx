import { UserAvatar } from "@/atlas/features/auth/UserAvatar";
import { AppBar } from "@/atlas/features/shell/AppBar";
import { ReportGeneratorLink } from "@/atlas/features/shell/ReportGeneratorLink";
import { messages } from "@/atlas/platform/messages";

import { GuidedFlow } from "./GuidedFlow";

// The /guided screen, laid out as the Get started journey's was: the navy band, exactly one viewport
// tall, the tracker on top and the step's card filling the rest (a long step scrolls inside it).
const TALL = "[@media(min-height:60rem)]";

export function GuidedScreen() {
  return (
    <div className="journey-band flex h-dvh flex-col overflow-hidden">
      <AppBar withNav={false}>
        <nav aria-label={messages.landing.navLabel}>
          <ReportGeneratorLink />
        </nav>
        <UserAvatar onDark />
      </AppBar>
      <main id="main" className={`flex min-h-0 flex-1 justify-center px-3 py-4 sm:px-4 ${TALL}:py-8`}>
        <div className={`flex min-h-0 w-full max-w-5xl flex-col gap-3 ${TALL}:gap-6`}>
          <p className={`sr-only text-center text-xs font-bold tracking-[0.14em] text-splash uppercase ${TALL}:not-sr-only`}>
            {messages.guidedFlow.eyebrow}
          </p>
          <GuidedFlow variant="page" />
        </div>
      </main>
    </div>
  );
}
