import Link from "next/link";

import { AccentText } from "@/development-dataworkbench/features/shell/AccentText";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

import { HeroFlow } from "./hero/HeroFlow";
import styles from "./hero/hero-flow.module.css";

const m = messages.landing;

// Landing hero (owner request 2026-12-15): the page's one h1 (R-18, referenced by the section's
// aria-labelledby), one line of text and one button on the left; on the right, how the platform
// turns the world's data into a product.
export function LandingHero() {
  return (
    <section aria-labelledby="landing-hero-title" className={styles.root}>
      <div className={styles.inner}>
        <div className={`${styles.copy} enter-seq`}>
          <h1 id="landing-hero-title" className={styles.title}><AccentText text={m.heroTitle} accent={m.heroTitleAccent} className={styles.accent} /></h1>
          <p className={styles.sub}>{m.heroBody}</p>
          <Link href={ROUTES.chat} className={styles.cta}>{m.heroOpen}</Link>
        </div>
        <HeroFlow />
      </div>
    </section>
  );
}
