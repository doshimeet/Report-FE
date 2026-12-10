import { ArrowRight, Play, Sparkles } from "lucide-react";
import Link from "next/link";

import { messages } from "@/atlas/platform/messages";
import { useJourneyStore } from "@/atlas/state/journey-store";
import { useIsSignedIn } from "@/atlas/state/session-store";
import { Button } from "@/components/ui/button";

import { HeroGlance } from "./HeroGlance";
import styles from "./hero.module.css";
import { HeroSearch } from "./HeroSearch";
import { ROUTES } from "@/atlas/platform/routes";

const m = messages.landing;

// The dark hero band above the storyboard window (the file keeps its old name). Left: eyebrow, the
// one h1 of the page (R-18, referenced by the section's aria-labelledby) with its accent word, the
// lead, the pill search and three pill actions. Right: a sample report summary (HeroGlance).
// "Knowledge Engine" is a demo button that jumps the storyboard to scene 2 (R-39). "Get started" and
// "Explore the widgets" stay separate links on purpose: the owner will refine each destination.
export function HeroFocalCard({
  onShowEngine,
}: {
  onShowEngine: () => void;
}) {
  // The canvas links show only once the person is signed in.
  const signedIn = useIsSignedIn();
  const resetJourney = useJourneyStore((state) => state.reset);
  const [before, accent, after] = m.heroTitleParts;
  return (
    <div className={styles.focal}>
      <div className={styles.copy}>
        <p className={`${styles.eyebrow} text-xs font-bold tracking-[0.14em] uppercase`}>
          {m.heroEyebrow}
        </p>
        <h1 id="landing-hero-title" className={styles.title}>
          {before}
          <span className={styles.accent}>{accent}</span>
          {after}
        </h1>
        <p className={styles.sub}>{m.heroBody}</p>
        <HeroSearch />
        <div className={styles.actions}>
          <Button
            type="button"
            size="lg"
            onClick={onShowEngine}
            className={`${styles.pill} bg-white text-navy hover:bg-white/90`}
          >
            <Sparkles aria-hidden />
            {m.hero.knowledgeEngine}
          </Button>
          {signedIn ? (
            <>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className={styles.ghostPill}
              >
                {/* "Get started" opens the four-step journey (owner request 2026-12-10), fresh each time. */}
                <Link href={ROUTES.start} onClick={() => resetJourney()}>
                  <Play aria-hidden />
                  {m.ctaStart}
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className={styles.ghostPill}
              >
                <Link href={ROUTES.workspace}>
                  {m.ctaExplore}
                  <ArrowRight aria-hidden className="rtl:rotate-180" />
                </Link>
              </Button>
            </>
          ) : null}
        </div>
      </div>
      <HeroGlance />
    </div>
  );
}
