import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import { useMotionAllowed } from "@/development-dataworkbench/features/shell/use-reveal";
import { messages } from "@/development-dataworkbench/platform/messages";

import { ISO_BARS, ISO_SLAB, ISO_VIEWBOX } from "./hero-iso";
import styles from "./hero.module.css";

const m = messages.landing;

// The hero's right side (owner request 2026-12-11: "one meaningful 3D that encompasses our holistic
// vision"): one 3D scene of the whole product, sources at the bottom, a canvas of widgets in the
// middle and the finished report on top, with data flowing up through them (HeroStack3D, three.js).
// It fills the column on its own, so nothing overlaps. The scene is decorative and hidden from
// assistive technology; a text description says what it shows. It loads only in the browser; until
// it does, or without WebGL, the flat isometric chart stands in. Under reduced motion it renders
// once, still, and it stops drawing while it is off screen. A caption chip sits under it.
const HeroStack3D = dynamic(() => import("./HeroStack3D"), {
  ssr: false,
  loading: () => <IsoFallback />,
});

export function HeroPreview() {
  const motion = useMotionAllowed();
  const slotRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  // Stop drawing while the scene is off screen.
  useEffect(() => {
    const node = slotRef.current;
    if (!node || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) =>
      setInView(entry.isIntersecting),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section aria-label={m.preview.sceneLabel} className={styles.preview}>
      <p className="sr-only">{m.preview.sceneDescription}</p>
      <div ref={slotRef} aria-hidden className={styles.stack3d}>
        <HeroStack3D
          still={!motion}
          paused={!inView}
          labels={m.preview.layers}
          fallback={<IsoFallback />}
        />
      </div>
      <p className={styles.floatChip}>
        <span aria-hidden className="size-2 rounded-full bg-success" />
        {m.preview.chip}
      </p>
    </section>
  );
}

// The flat isometric chart: shown while the 3D chart loads, and in its place without WebGL.
function IsoFallback() {
  return (
    <svg aria-hidden viewBox={ISO_VIEWBOX} className={styles.iso}>
      <defs>
        <linearGradient id="hero-iso-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--card)" />
          <stop offset="1" stopColor="#cde8f8" />
        </linearGradient>
      </defs>
      <ellipse
        cx="275"
        cy="335"
        rx="150"
        ry="22"
        fill="color-mix(in srgb, var(--navy) 12%, transparent)"
      />
      <polygon points={ISO_SLAB.front} fill="var(--line)" />
      <polygon points={ISO_SLAB.side} fill="#c3d1de" />
      <polygon points={ISO_SLAB.top} fill="var(--card)" stroke="var(--line)" />
      {ISO_BARS.map((bar, index) => (
        <g
          key={index}
          className={styles.isoBar}
          style={{ animationDelay: `${0.2 + index * 0.05}s` }}
        >
          <polygon points={bar.front} fill="var(--accent-blue)" />
          <polygon points={bar.side} fill="var(--primary)" />
          <polygon points={bar.top} fill="url(#hero-iso-top)" />
        </g>
      ))}
    </svg>
  );
}
