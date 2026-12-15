import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";

import { messages } from "@/development-dataworkbench/platform/messages";
import { useIsSignedIn } from "@/development-dataworkbench/state/session-store";
import { Button } from "@/components/ui/button";

import { HeroPreview } from "./HeroPreview";
import styles from "./hero.module.css";
import { HeroSearch } from "./HeroSearch";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const m = messages.landing;

// The light hero above the storyboard window (design refresh 2026-12-11, from the mockup; the file
// keeps its old name). Left: a plain label, the one h1 of the page (R-18, referenced by the
// section's aria-labelledby) with its key word in a solid primary pill, the lead, the search and
// two actions. Right: two sample widgets on blue shapes (HeroPreview).
// "Knowledge Engine" is a demo button that jumps the storyboard to scene 2 (R-39). "Get started" and
// "Explore the widgets" stay separate links on purpose: the owner will refine each destination.
export function HeroFocalCard({
  onShowEngine,
}: {
  onShowEngine: () => void;
}) {
  // The canvas links show only once the person is signed in.
  const signedIn = useIsSignedIn();
  const [before, accent, after] = m.heroTitleParts;
  return (
    <div className={styles.focal}>
      <div className={`${styles.copy} enter-seq`}>
        <p className={styles.eyebrow}>{m.heroLabel}</p>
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
            className={styles.pill}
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
                <Link href={ROUTES.workspace}>
                  {m.ctaExplore}
                  <ArrowRight aria-hidden className="rtl:rotate-180" />
                </Link>
              </Button>
            </>
          ) : null}
        </div>
      </div>
      <HeroPreview />
    </div>
  );
}
