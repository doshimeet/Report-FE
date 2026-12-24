"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";

import { POPULATION_2024 } from "@/development-dataworkbench/domain/income-groups";
import { calculate, OPERATIONS, type Operation } from "@/development-dataworkbench/domain/statistics";
import { useMotionAllowed } from "@/development-dataworkbench/features/shell/use-reveal";
import { messages } from "@/development-dataworkbench/platform/messages";

import styles from "./calculation-meter.module.css";
import { Choices } from "./Choices";
import { useSeen } from "./use-seen";

const m = messages.landing.calculate;
const number = new Intl.NumberFormat("en-US");

const GROUPS = POPULATION_2024.map(({ name, value }) => ({ name, values: [{ label: "2024", value }] }));
// Subtract takes the first of these less the second.
const FIRST = 2;
const SECOND = 1;

/** The result of the same calculation the workspace uses, over the first `count` groups. */
function result(operation: Operation, count = GROUPS.length): number {
  if (count === 0) return 0;
  if (count === 1) return GROUPS[0].values[0].value;
  const chosen = { view: operation, per: "label" as const, first: GROUPS[FIRST].name, second: GROUPS[SECOND].name };
  return Math.round(calculate(GROUPS.slice(0, count), operation, chosen).rows[0].value);
}

interface Step {
  operation: Operation;
  value: number;
  /** The groups the reading comes from. */
  from: readonly number[];
  ms: number;
}

const all = GROUPS.map((_, i) => i);
const sizes: number[] = POPULATION_2024.map(({ value }) => value);
const FROM: Record<Operation, readonly number[]> = {
  add: all,
  subtract: [FIRST, SECOND],
  average: all,
  minimum: [sizes.indexOf(Math.min(...sizes))],
  maximum: [sizes.indexOf(Math.max(...sizes))],
};
// Add feeds the meter one group at a time; the other operations give their reading at once.
const STEPS: readonly Step[] = OPERATIONS.flatMap((operation): Step[] =>
  operation === "add"
    ? [0, ...all.map((i) => i + 1)].map((count) => ({ operation, value: result("add", count), from: all.slice(0, count), ms: count === all.length ? 3200 : count ? 1900 : 600 }))
    : [{ operation, value: result(operation), from: FROM[operation], ms: 3400 }]
);
const TOTAL = all.length;

const DIGITS = 10;
const PLACES = Array.from({ length: DIGITS }, (_, i) => 10 ** (DIGITS - 1 - i));
// A strip starts within its first ten digits and rolls at most two turns less one digit further.
const CELLS = 31;
const ROLL_MS = 1250;
const LATER_MS = 55;
const at = (position: number) => `translateY(${(-position * 100) / CELLS}%)`;

// The wheels of the meter. Each glides forward to its digit in one movement, the last ones a full turn
// further and a little longer, so they come to rest from left to right. The browser animates the strips
// itself, which keeps them smooth while the page is busy.
function Wheels({ value, still }: { value: number; still: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  useEffect(() => {
    const strips = ref.current?.querySelectorAll<HTMLElement>("[data-strip]");
    if (!strips) return;
    const changed = last.current !== value;
    last.current = value;
    strips.forEach((strip, i) => {
      const digit = Math.floor(value / PLACES[i]) % 10;
      // From where the strip is now, also when it is still rolling.
      const offset = new DOMMatrix(getComputedStyle(strip).transform).m42;
      const from = ((-offset * CELLS) / (strip.offsetHeight || 1)) % 10;
      for (const running of strip.getAnimations()) running.cancel();
      strip.style.transform = at(digit);
      if (still || !changed) return;
      const forward = (digit - from + 10) % 10;
      const to = from + forward + (i >= DIGITS / 2 ? 10 : 0);
      strip.animate([{ transform: at(from) }, { transform: at(to) }], {
        duration: ROLL_MS + i * LATER_MS,
        easing: "cubic-bezier(.4, 0, .15, 1)",
      });
    });
  }, [value, still]);

  const used = value ? String(value).length : 1;
  return (
    <div ref={ref} aria-hidden className={styles.wheels}>
      {PLACES.map((place, i) => (
        <Fragment key={place}>
          <span className={styles.wheel} data-unused={DIGITS - i > used || undefined}>
            <span data-strip className={styles.strip}>{Array.from({ length: CELLS }, (_, n) => <i key={n}>{n % 10}</i>)}</span>
          </span>
          {i < DIGITS - 1 && (DIGITS - 1 - i) % 3 === 0 ? <span className={styles.comma} data-unused={DIGITS - i > used || undefined}>,</span> : null}
        </Fragment>
      ))}
    </div>
  );
}

// A calculation shown as an electricity meter: the groups feed it and its wheels turn to the result (owner
// request 2026-12-24). It goes through the operations once when in view; choosing one takes over.
export function CalculationMeter() {
  const allowed = useMotionAllowed();
  const ref = useRef<HTMLElement>(null);
  const seen = useSeen(ref, allowed);
  const [auto, setAuto] = useState(true);
  const [chosen, setChosen] = useState<number | null>(null);
  const index = chosen ?? (allowed ? 0 : TOTAL);
  const step = STEPS[index];

  useEffect(() => {
    const next = STEPS[index + 1];
    if (!allowed || !seen || !next || (!auto && next.operation !== step.operation)) return;
    const timer = setTimeout(() => setChosen(index + 1), step.ms);
    return () => clearTimeout(timer);
  }, [allowed, auto, seen, index, step]);

  const choose = (operation: Operation) => {
    setAuto(false);
    setChosen(operation === "add" && !allowed ? TOTAL : STEPS.findIndex((one) => one.operation === operation));
  };

  return (
    <figure ref={ref} aria-label={m.example} className={styles.figure}>
      <Choices label={m.choose} options={OPERATIONS.map((one) => [one, messages.statistics.views[one]] as const)} value={step.operation} onChoose={choose} />
      <div className={styles.meter}>
        <p className={styles.plate}><span>{m.measure}</span><span>{m.unit}</span></p>
        <Wheels value={step.value} still={!allowed} />
        <div aria-hidden className={styles.disc}><i key={index} data-turning={(allowed && index > 0) || undefined} /></div>
        <p className={styles.result}>{m.results[step.operation]}</p>
        <p className="sr-only">{number.format(result(step.operation))}</p>
      </div>
      <ul className={styles.groups}>
        {POPULATION_2024.map(({ name, value }, i) => (
          <li key={name} data-on={step.from.includes(i) || undefined} style={{ "--i": i } as CSSProperties}>
            <span>{name}</span>
            <b>{number.format(value)}</b>
          </li>
        ))}
      </ul>
      <figcaption className={styles.source}>{m.source}</figcaption>
    </figure>
  );
}
