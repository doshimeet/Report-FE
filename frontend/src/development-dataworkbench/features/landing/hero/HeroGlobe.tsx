import { useEffect, useRef, type RefObject } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";

import type { GlobeScene } from "./globe-scene";
import styles from "./globe-hero.module.css";

// The hero's 3D scene behind the headline (see globe-scene.ts). The canvas fills the hero and runs
// on below it, where it fades out under the next section; the
// globe is placed below the headline, at `GLOBE_AT` of the space left under it (less on phones). three.js loads only
// in the browser, in its own chunk. Without WebGL the canvas stays empty on the hero's background.
// Under reduced motion it draws one still frame; off screen it stops drawing. Decorative, so hidden
// from assistive technology.
const GLOBE_AT = 0.55;
const GLOBE_AT_NARROW = 0.38; // phones: the headline wraps, so less room above the globe

export function HeroGlobe({ copyRef }: { copyRef: RefObject<HTMLElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = canvas?.parentElement;
    if (!canvas || !box) return;
    let scene: GlobeScene | null = null;
    let cancelled = false;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const fit = () => {
      if (!scene) return;
      // The canvas is taller than the hero (the water runs on below it); place the globe by the hero.
      const { width, height, top } = canvas.getBoundingClientRect();
      const hero = box.getBoundingClientRect().height;
      const copy = copyRef.current?.getBoundingClientRect();
      const below = copy ? copy.bottom - top : hero * 0.4;
      scene.resize(width, height, below + (hero - below) * (width < 640 ? GLOBE_AT_NARROW : GLOBE_AT), hero);
    };
    const resizer = new ResizeObserver(fit);
    const watcher = new IntersectionObserver(([entry]) => scene?.setRunning(entry.isIntersecting));

    void import("./globe-scene").then(({ createGlobeScene }) => {
      if (cancelled) return;
      try {
        scene = createGlobeScene(canvas, {
          dataLabel: messages.landing.hero.dataLabel,
          dotsUrl: "/hero/world-dots.png",
          still,
        });
      } catch {
        return; // no WebGL: the hero keeps its plain background
      }
      fit();
      resizer.observe(box);
      if (copyRef.current) resizer.observe(copyRef.current);
      watcher.observe(box);
    });

    return () => {
      cancelled = true;
      resizer.disconnect();
      watcher.disconnect();
      scene?.dispose();
    };
  }, [copyRef]);

  return <canvas ref={canvasRef} aria-hidden className={styles.canvas} />;
}
