import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { ChatGraphs } from "@/development-dataworkbench/features/chat/ChatGraphs";
import { WidgetDrawing, type ThumbnailSlot } from "@/development-dataworkbench/features/editor/PageThumbnail";
import { AccentText } from "@/development-dataworkbench/features/shell/AccentText";
import { Reveal } from "@/development-dataworkbench/features/shell/Reveal";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

import { CalculationMeter } from "./CalculationMeter";
import { ChatSession } from "./ChatSession";
import { ExportFiles } from "./ExportFiles";
import { ProductPool, type Layout } from "./ProductPool";
import { ProofTrace } from "./ProofTrace";
import styles from "./landing-story.module.css";

const m = messages.landing;

// The screens under the hero (owner request 2026-12-15: a longer page, at least five screens, that
// talks about widgets). Each makes one point with one picture, at least as high as the window on a
// computer. They follow the order of the work: the world on
// a map, the evidence, the chat, calculations, pages, files. Every figure is a World
// Bank figure (domain/electricity-access.ts and domain/income-groups.ts).
function Screen({ id, text, className, backdrop, children }: {
  id: string;
  text: { title: ReactNode; accent?: string; body?: string };
  className: string;
  backdrop?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={`section-${id}`} aria-labelledby={`landing-${id}`} className={`${styles.screen} ${className}`}>
      {backdrop}
      <div className={styles.inner}>
        <Reveal className={styles.copy}>
          <h2 id={`landing-${id}`} className={styles.title}>{typeof text.title === "string" && text.accent ? <AccentText text={text.title} accent={text.accent} /> : text.title}</h2>
          {text.body ? <p className={styles.body}>{text.body}</p> : null}
        </Reveal>
        {children}
      </div>
    </section>
  );
}

// A wide drawing, and a narrower one for phones, where the wide one's text would be too small to read.
function WideDrawing({ type: kind, w, h }: { type: ThumbnailSlot["type"]; w: number; h: number }) {
  return (
    <>
      <WidgetDrawing type={kind} w={w} h={h} className={`${styles.drawing} ${styles.roomy}`} />
      <WidgetDrawing type={kind} w={190} h={Math.min(h, 120)} className={`${styles.drawing} ${styles.narrow}`} />
    </>
  );
}

// Loaded after the page: the map library and the country shapes are far larger than the page itself.
const AccessMap = dynamic(() => import("./AccessMap").then((module) => module.AccessMap), {
  ssr: false,
  loading: () => <div className={styles.mapPlace} />,
});

export function WidgetsScreen() {
  return (
    <Screen id="widgets" text={m.widgets} className={styles.widgets}>
      <AccessMap />
    </Screen>
  );
}

export function ProofScreen() {
  return (
    <Screen id="proof" text={m.proof} className={styles.proof}>
      <Reveal from="right">
        <ProofTrace drawing={<WideDrawing type="area" w={250} h={165} />} />
      </Reveal>
    </Screen>
  );
}

export function AskScreen() {
  return (
    <Screen id="ask" text={m.ask} className={styles.ask} backdrop={<ChatGraphs busy={false} talking={false} />}>
      <Reveal>
        <ChatSession products={[<WideDrawing key="trend" type="line" w={400} h={130} />, <WideDrawing key="groups" type="bar" w={400} h={130} />]} />
      </Reveal>
    </Screen>
  );
}

export function CalculateScreen() {
  return (
    <Screen id="calculate" text={m.calculate} className={styles.calculate}>
      <Reveal><CalculationMeter /></Reveal>
    </Screen>
  );
}

// The end of the headline follows the layout in the picture. Read aloud, it is one fixed sentence.
export function PagesScreen() {
  const [layout, setLayout] = useState<Layout>("pages");
  const title = (
    <>
      <span className="sr-only">{m.pages.title}</span>
      <span aria-hidden>
        {m.pages.start}
        <span className={styles.endings}>
          {Object.entries(m.pages.endings).map(([one, words]) => <span key={one} data-on={one === layout || undefined}>{words}</span>)}
        </span>
      </span>
    </>
  );
  return (
    <Screen id="pages" text={{ title, body: m.pages.body }} className={styles.pages}>
      <Reveal><ProductPool onLayout={setLayout} /></Reveal>
    </Screen>
  );
}

export function FilesScreen() {
  return (
    <Screen id="files" text={m.files} className={styles.files}>
      <ExportFiles className={styles.formats} />
      <Link href={ROUTES.chat} className={styles.cta}>{m.heroOpen}</Link>
    </Screen>
  );
}
