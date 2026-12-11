"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

// Reveal-on-scroll, once (design refresh 2026-12-11, after the owner's reference page): an element
// is visible in the server render, without script and under reduced motion. In the browser it is
// hidden until it first enters the viewport, then shown for good: it never hides again.

export type RevealState = "idle" | "pending" | "shown";

const noSubscribe = () => () => {};

function motionAllowed() {
  return (
    "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** True in the browser when the animations may run; false on the server and under reduced motion. */
export function useMotionAllowed() {
  return useSyncExternalStore(noSubscribe, motionAllowed, () => false);
}

/** Becomes true once, the first time the element is at least `threshold` in view. */
function useEnteredOnce<T extends Element>(enabled: boolean, threshold = 0.15) {
  const ref = useRef<T | null>(null);
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!enabled || entered || !node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          setEntered(true);
        }
      },
      { threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, entered, threshold]);
  return { ref, entered };
}

export function useRevealOnce<T extends Element>() {
  const allowed = useMotionAllowed();
  const { ref, entered } = useEnteredOnce<T>(allowed);
  const state: RevealState = !allowed ? "idle" : entered ? "shown" : "pending";
  return { ref, state };
}

/** Counts from 0 to `value` once, when the element first enters the viewport (ease-out, 1.2 s). */
export function useCountUpOnce<T extends Element>(value: number, decimals = 0, durationMs = 1200) {
  const allowed = useMotionAllowed();
  const { ref, entered } = useEnteredOnce<T>(allowed);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!entered) return;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      setProgress(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [entered, durationMs]);
  const shown = allowed ? Number((value * progress).toFixed(decimals)) : value;
  return { ref, shown };
}

/** True for the first `ms` after mount, so an entrance animation plays once and never replays when a
 *  panel is reopened. The look lives in globals.css under [data-entering]. */
export function useEnteringOnce(ms = 1800) {
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setEntering(false), ms);
    return () => window.clearTimeout(timer);
  }, [ms]);
  return entering;
}
