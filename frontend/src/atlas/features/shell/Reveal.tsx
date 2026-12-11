"use client";

import { createElement, type CSSProperties, type ReactNode } from "react";

import { useCountUpOnce, useRevealOnce } from "./use-reveal";

type RevealTag = "div" | "li" | "section" | "ul" | "header" | "nav";

// Presentational wrapper for useRevealOnce (R-27): fades its content up, or in from a side, the
// first time it scrolls into view. `delay` staggers siblings (seconds). The look lives in
// globals.css under [data-reveal]; it is off under prefers-reduced-motion.
export function Reveal({
  as = "div",
  from = "up",
  delay = 0,
  className,
  style,
  children,
  ...rest
}: {
  as?: RevealTag;
  from?: "up" | "left" | "right";
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
} & Record<`aria-${string}`, string | undefined>) {
  const { ref, state } = useRevealOnce<HTMLElement>();
  return createElement(
    as,
    {
      ...rest,
      ref,
      className,
      "data-reveal": state,
      "data-reveal-from": from,
      style: delay ? { ...style, transitionDelay: `${delay}s` } : style,
    },
    children
  );
}

/** A number that counts up once when it scrolls into view. Screen readers get the final value only. */
export function CountUp({
  value,
  decimals = 0,
  suffix = "",
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const { ref, shown } = useCountUpOnce<HTMLSpanElement>(value, decimals);
  const final = `${value.toFixed(decimals)}${suffix}`;
  return (
    <span className={className}>
      <span className="sr-only">{final}</span>
      <span ref={ref} aria-hidden className="tabular-nums">
        {shown.toFixed(decimals)}
        {suffix}
      </span>
    </span>
  );
}
