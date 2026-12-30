

import { messages } from "@/development-dataworkbench/platform/messages";
import { useIsSignedIn } from "@/development-dataworkbench/state/session-store";
import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { AppBar } from "@/development-dataworkbench/features/shell/AppBar";
import { ReportGeneratorLink } from "@/development-dataworkbench/features/shell/ReportGeneratorLink";

import { LandingFooter } from "./LandingFooter";
import { LandingHero } from "./LandingHero";
import { AskScreen, CalculateScreen, FilesScreen, PagesScreen, ProofScreen, WidgetsScreen } from "./LandingStory";
import { StatsBand } from "./StatsBand";
import { SAMPLES_ALLOWED } from "@/development-dataworkbench/services/config";

// Presentational (R-27): static content only, so no screen hook is needed yet.
// PROPOSED (R-35): skip link at an 8px offset with 16px/8px padding. Other sizes are noted in each part.
// No sidebar here (owner request 2026-12-14): the white top bar with the Workspace link and the
// avatar, over the full-width page.
export function LandingScreen() {
  const signedIn = useIsSignedIn();
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only rounded-button bg-card px-4 py-2 font-semibold text-primary focus:not-sr-only focus:absolute focus:start-2 focus:top-[calc(var(--bar-height)+0.5rem)] focus:z-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {messages.landing.skipToMain}
      </a>
      <AppBar withNav={false}>
        {signedIn ? (
          <nav aria-label={messages.landing.navLabel}>
            <ReportGeneratorLink />
          </nav>
        ) : null}
        <UserAvatar />
      </AppBar>
      <main id="main" className="flex-1">
        <LandingHero />
        <WidgetsScreen />
        <ProofScreen />
        <AskScreen />
        <CalculateScreen />
        <PagesScreen />
        {/* Its figures are those of the sample report, which live mode does not have. */}
        {SAMPLES_ALLOWED ? <StatsBand /> : null}
        <FilesScreen />
      </main>
      <LandingFooter />
    </div>
  );
}
