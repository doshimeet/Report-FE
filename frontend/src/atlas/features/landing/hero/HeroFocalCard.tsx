import { ArrowRight, Plus, Sparkles } from "lucide-react";
import Link from "next/link";

import { messages } from "@/atlas/platform/messages";
import { useIsSignedIn } from "@/atlas/state/session-store";
import { Button } from "@/components/ui/button";

import styles from "./hero.module.css";

const m = messages.landing;

// Headline block above the storyboard window, so it stays visible and usable in every scene
// (the file keeps its old name; it is no longer a card inside the stage). Three actions.
// "Knowledge Engine" is a demo button that jumps the storyboard to scene 2 (open question for the
// owner, R-39). It shows at every width. "New report" and
// "Explore the widgets" are separate links, kept separate on purpose: the owner will refine each
// destination later. h1 id is referenced by the section's aria-labelledby: the page has this one
// h1 (R-18).
export function HeroFocalCard({
  onShowEngine,
}: {
  onShowEngine: () => void;
}) {
  // The canvas links show only once the person is signed in.
  const signedIn = useIsSignedIn();
  return (
    <div className={styles.focal}>
      <div className={styles.copy}>
        <p
          className={`${styles.eyebrow} text-xs font-semibold tracking-[0.12em] text-accent-foreground uppercase`}
        >
          {m.heroEyebrow}
        </p>
        <h1
          id="landing-hero-title"
          className={`${styles.title} font-bold text-accent-foreground`}
        >
          {m.heroTitle}
        </h1>
        <p className={`${styles.sub} text-base text-muted-foreground`}>
          {m.heroBody}
        </p>
      </div>
      <div className={styles.actions}>
        <Button
          type="button"
          size="lg"
          onClick={onShowEngine}
          className="bg-accent-foreground text-card hover:bg-primary max-[960px]:min-h-11"
        >
          <Sparkles aria-hidden />
          {m.hero.knowledgeEngine}
        </Button>
        {signedIn ? (
          <>
        <Button asChild size="lg" className="max-[960px]:min-h-11">
          <Link href="/canvas">
            <Plus aria-hidden />
            {m.ctaNew}
          </Link>
        </Button>
        <Button asChild size="lg" variant="ghost" className="max-[960px]:min-h-11">
          <Link href="/canvas">
            {m.ctaExplore}
            <ArrowRight aria-hidden className="rtl:rotate-180" />
          </Link>
        </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
