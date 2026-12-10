import { AppBar } from "@/atlas/features/shell/AppBar";
import { ReportGeneratorLink } from "@/atlas/features/shell/ReportGeneratorLink";
import { UserAvatar } from "@/atlas/features/auth/UserAvatar";
import { messages } from "@/atlas/platform/messages";
import { useJourneyStore } from "@/atlas/state/journey-store";

import { StepCountry } from "./StepCountry";
import { StepLens } from "./StepLens";
import { StepTracker } from "./StepTracker";
import { StepView } from "./StepView";
import { StepYou } from "./StepYou";


// The "Get started" journey (owner request 2026-12-10): one question per step inside a white card on
// the page tone, with the tracker on top. Reads the journey store (R-27: the steps stay small).
// PROPOSED (R-35): 64rem card, 32px radius, the widget card shadow.
export function JourneyScreen() {
  const step = useJourneyStore((state) => state.step);
  return (
    <div className="journey-band flex min-h-dvh flex-col">
      <AppBar withNav={false}>
        <nav aria-label={messages.landing.navLabel}>
          <ReportGeneratorLink />
        </nav>
        <UserAvatar onDark />
      </AppBar>
      <main id="main" className="flex flex-1 justify-center px-4 py-8 sm:py-12">
        <div className="flex w-full max-w-5xl flex-col gap-8">
          <div className="flex w-full flex-col items-center gap-5">
            <p className="text-xs font-bold tracking-[0.14em] text-splash uppercase">{messages.journey.eyebrow}</p>
            <StepTracker step={step} />
          </div>
          <div className="rounded-[32px] bg-card p-6 text-ink shadow-[0_24px_60px_-12px_rgb(0_0_0/0.45)] sm:p-10">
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
