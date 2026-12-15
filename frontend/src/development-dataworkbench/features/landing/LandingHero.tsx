"use client";

import { useRef } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";

import { HeroGlobe } from "./hero/HeroGlobe";
import styles from "./hero/globe-hero.module.css";

const m = messages.landing;

// Landing hero (owner request 2026-12-15, from design/hero-b-3d.html): the page's one h1 (R-18,
// referenced by the section's aria-labelledby) and one line of text over a 3D scene. Data flows
// into a turning globe and the products made from it orbit around it. No buttons here: the top
// bar carries the way in.
export function LandingHero() {
  const copyRef = useRef<HTMLDivElement>(null);
  const [before, accent, after] = m.heroTitleParts;
  return (
    <section aria-labelledby="landing-hero-title" className={styles.root}>
      <HeroGlobe copyRef={copyRef} />
      <div ref={copyRef} className={`${styles.copy} enter-seq`}>
        <h1 id="landing-hero-title" className={styles.title}>
          {before}
          <span className={styles.accent}>{accent}</span>
          {after}
        </h1>
        <p className={styles.sub}>{m.heroBody}</p>
      </div>
    </section>
  );
}
