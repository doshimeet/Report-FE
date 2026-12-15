import { AppBar } from "@/development-dataworkbench/features/shell/AppBar";
import { ReportGeneratorLink } from "@/development-dataworkbench/features/shell/ReportGeneratorLink";
import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useJourneyStore } from "@/development-dataworkbench/state/journey-store";

import { StepCountry } from "./StepCountry";
import { StepLens } from "./StepLens";
import { StepTracker } from "./StepTracker";
import { StepView } from "./StepView";
import { StepYou } from "./StepYou";


// The "Get started" journey (owner request 2026-12-10): one question per step inside a white card on
// the page tone, with the tracker on top. The screen is exactly one viewport tall and the card is the
// same size on every step, filling the space under the tracker; a step that has more scrolls inside
// it (JourneyForm), so the whole card and its footer are always in view. Spacing
// opens up on tall screens. Reads the journey store (R-27: the steps stay small).
// PROPOSED (R-35): 64rem card, 24/32px radius, the widget card shadow.
// Only screens taller than 960px get the eyebrow and the roomier gaps; laptop heights stay tight.
const TALL = "[@media(min-height:60rem)]";

export function JourneyScreen() {
  const step = useJourneyStore((state) => state.step);
  return (
    <div className="journey-band flex h-dvh flex-col overflow-hidden">
      <AppBar withNav={false}>
        <nav aria-label={messages.landing.navLabel}>
          <ReportGeneratorLink />
        </nav>
        <UserAvatar onDark />
      </AppBar>
      <main
        id="main"
        className={`flex min-h-0 flex-1 justify-center px-3 py-4 sm:px-4 ${TALL}:py-8`}
      >
        <div
          className={`flex min-h-0 w-full flex-col gap-4 ${TALL}:gap-6 max-w-5xl`}
        >
          <div className="flex w-full shrink-0 flex-col items-center gap-3 sm:gap-4">
            <p
              className={`text-xs font-bold tracking-[0.14em] text-splash uppercase sr-only ${TALL}:not-sr-only`}
            >
              {messages.journey.eyebrow}
            </p>
            <StepTracker step={step} />
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] bg-card text-ink shadow-[0_24px_60px_-12px_rgb(0_0_0/0.45)] sm:rounded-[32px]">
            {step === 1 ? (
              <StepYou />
            ) : step === 2 ? (
              <StepCountry />
            ) : step === 3 ? (
              <StepLens />
            ) : (
              <StepView />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
