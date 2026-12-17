import Link from "next/link";
import type { ReactNode } from "react";

import { ACCESS_2024 } from "@/development-dataworkbench/domain/electricity-access";
import { ChatGraphs } from "@/development-dataworkbench/features/chat/ChatGraphs";
import { PageThumbnail, WidgetDrawing, type ThumbnailSlot } from "@/development-dataworkbench/features/editor/PageThumbnail";
import { AccentText } from "@/development-dataworkbench/features/shell/AccentText";
import { Reveal } from "@/development-dataworkbench/features/shell/Reveal";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

import { Checked } from "./hero/HeroProducts";
import styles from "./landing-story.module.css";

const m = messages.landing;

// The screens under the hero (owner request 2026-12-15: a longer page, at least five screens, that
// talks about widgets). Each makes one point with one picture, at least as high as the window on a
// computer. They follow the order of the work: widgets, their evidence, the chat, pages, files. Every
// figure is a World Bank figure (domain/electricity-access.ts).
function Screen({ id, text, className, backdrop, children }: {
  id: string;
  text: { title: string; accent: string; body?: string };
  className: string;
  backdrop?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`landing-${id}`} className={`${styles.screen} ${className}`}>
      {backdrop}
      <div className={styles.inner}>
        <Reveal className={styles.copy}>
          <h2 id={`landing-${id}`} className={styles.title}><AccentText text={text.title} accent={text.accent} /></h2>
          {text.body ? <p className={styles.body}>{text.body}</p> : null}
        </Reveal>
        {children}
      </div>
    </section>
  );
}

// A wide drawing, and a narrower one for phones, where the wide one's text would be too small to read.
function WideDrawing({ kind, w, h }: { kind: ThumbnailSlot["kind"]; w: number; h: number }) {
  return (
    <>
      <WidgetDrawing kind={kind} w={w} h={h} className={`${styles.drawing} ${styles.roomy}`} />
      <WidgetDrawing kind={kind} w={190} h={Math.min(h, 120)} className={`${styles.drawing} ${styles.narrow}`} />
    </>
  );
}

type Kind = keyof typeof m.widgets.kinds;

// w and h are the drawing's own units. Wide cards are drawn wider, so text is one size on all of them.
const CARDS: readonly { kind: Kind; w: number; h: number; place: string }[] = [
  { kind: "line", w: 330, h: 204, place: styles.big },
  { kind: "stat", w: 150, h: 80, place: "" },
  { kind: "pie", w: 150, h: 80, place: "" },
  { kind: "bar", w: 330, h: 80, place: styles.wide },
  { kind: "text", w: 330, h: 80, place: styles.wide },
  { kind: "scatter", w: 150, h: 80, place: "" },
  { kind: "datatable", w: 150, h: 80, place: "" },
];

export function WidgetsScreen() {
  return (
    <Screen id="widgets" text={m.widgets} className={styles.widgets}>
      <ul className={styles.grid}>
        {CARDS.map(({ kind, w, h, place }, i) => (
          <Reveal as="li" key={kind} delay={i * 0.06} className={`${styles.card} ${place}`}>
            {place ? <WideDrawing kind={kind} w={w} h={h} /> : <WidgetDrawing kind={kind} w={w} h={h} className={styles.drawing} />}
            <p className={styles.kind}>{m.widgets.kinds[kind]}</p>
          </Reveal>
        ))}
      </ul>
    </Screen>
  );
}

export function ProofScreen() {
  const [before, after] = m.proof.claim;
  return (
    <Screen id="proof" text={m.proof} className={styles.proof}>
      <Reveal from="right" className={styles.evidence}>
        <figure aria-label={m.proof.example}>
          <div className={`${styles.card} ${styles.claimCard}`}>
            <p className={styles.claim}>
              {before} <span className={styles.number}>{ACCESS_2024[0].value}%<svg aria-hidden viewBox="0 0 16 12"><Checked x={0} y={0} color="currentColor" /></svg></span> {after}
            </p>
            <WideDrawing kind="area" w={330} h={150} />
          </div>
          <dl className={styles.panel}>
            {m.proof.fields.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </figure>
      </Reveal>
    </Screen>
  );
}

export function AskScreen() {
  return (
    <Screen id="ask" text={m.ask} className={styles.ask} backdrop={<ChatGraphs busy={false} talking={false} />}>
      <figure aria-label={m.ask.example} className={styles.talk}>
        <Reveal><p className={styles.question}>{m.ask.question}</p></Reveal>
        <Reveal delay={0.25}><p className={styles.answer}>{m.ask.answer}</p></Reveal>
        <Reveal delay={0.45} className={styles.card}><WideDrawing kind="line" w={400} h={170} /></Reveal>
      </figure>
    </Screen>
  );
}

const slot = (kind: ThumbnailSlot["kind"], size: ThumbnailSlot["size"]): ThumbnailSlot => ({ kind, size });
const PAGES: readonly (readonly (readonly ThumbnailSlot[])[])[] = [
  [[slot("text", "full")], [slot("bar", "half"), slot("pie", "half")]],
  [[slot("stat", "third"), slot("stat", "third"), slot("stat", "third")], [slot("area", "full")]],
  [[slot("scatter", "half"), slot("line", "half")], [slot("datatable", "full")]],
];

export function PagesScreen() {
  return (
    <Screen id="pages" text={m.pages} className={styles.pages}>
      <div aria-hidden className={styles.sheets}>
        {PAGES.map((rows, i) => (
          <Reveal key={i} delay={i * 0.12} className={styles.sheet}><PageThumbnail rows={rows} /></Reveal>
        ))}
      </div>
    </Screen>
  );
}

const FILES: readonly { format: keyof typeof m.files.formats; shape: string; kind: Kind; w: number; h: number }[] = [
  { format: "pdf", shape: styles.paper, kind: "bar", w: 130, h: 80 },
  { format: "word", shape: styles.paper, kind: "line", w: 130, h: 80 },
  { format: "slides", shape: styles.slide, kind: "pie", w: 150, h: 72 },
  { format: "web", shape: styles.browser, kind: "stat", w: 150, h: 72 },
];

export function FilesScreen() {
  return (
    <Screen id="files" text={m.files} className={styles.files}>
      <ul className={styles.formats}>
        {FILES.map(({ format, shape, kind, w, h }, i) => (
          <Reveal as="li" key={format} delay={i * 0.08}>
            <div aria-hidden className={`${styles.file} ${shape}`}>
              <WidgetDrawing kind={kind} w={w} h={h} className={styles.drawing} />
              <i /><i /><i />
            </div>
            <p>{m.files.formats[format]}</p>
          </Reveal>
        ))}
      </ul>
      <Link href={ROUTES.chat} className={styles.cta}>{m.heroOpen}</Link>
    </Screen>
  );
}
