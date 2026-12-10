import { messages } from "@/atlas/platform/messages";

import Link from "next/link";

import { useIsSignedIn } from "@/atlas/state/session-store";
import { UserAvatar } from "@/atlas/features/auth/UserAvatar";
import { AppBar } from "@/atlas/features/shell/AppBar";
import { AppFooter } from "@/atlas/features/shell/AppFooter";

import { EditorBand } from "./EditorBand";
import { LandingHero } from "./LandingHero";
import { ValueStatements } from "./ValueStatements";
import { ROUTES } from "@/atlas/platform/routes";

// Presentational (R-27): static content only, so no screen hook is needed yet.
// PROPOSED (R-35): skip link at an 8px offset with 16px/8px padding. Other sizes are noted in each part.
export function LandingScreen() {
  const signedIn = useIsSignedIn();
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only rounded-md bg-card px-4 py-2 font-semibold text-primary focus:not-sr-only focus:absolute focus:start-2 focus:top-[calc(var(--bar-height)+0.5rem)] focus:z-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {messages.landing.skipToMain}
      </a>
      <AppBar withNav={false}>
        {signedIn ? (
          <nav aria-label={messages.landing.navLabel}>
            <Link
              href={ROUTES.workspace}
              className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold text-white hover:bg-white/10"
            >
              {messages.landing.navCanvas}
            </Link>
          </nav>
        ) : null}
        <UserAvatar onDark />
      </AppBar>
      <main id="main" className="flex-1">
        <LandingHero />
        <ValueStatements />
        <EditorBand />
      </main>
      <AppFooter note={messages.landing.closingNote} />
    </div>
  );
}
