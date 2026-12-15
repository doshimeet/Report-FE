import { ArrowDown, Globe2, Landmark } from "lucide-react";
import { cn } from "cn";

import { cardToneFor, type WidgetContent, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";

import { IndicatorDeck } from "./IndicatorDeck";

const m = messages.scorecard;

// One screen per section: the viewport less the 48px workspace bar. Each section snaps into place
// as the page scrolls (the scroll container in EditorScreen has proximity snapping).
const SCREEN = "min-h-[calc(100dvh-3rem)] snap-start";

// Chart kinds need a fixed height to draw in; figure and text kinds take their own height.
const SLOT_HEIGHT: Partial<Record<WidgetModel["content"]["kind"], string>> = {
  bar: "h-80 lg:h-96",
  line: "h-80 lg:h-96",
  area: "h-80 lg:h-96",
};

/** One full screen of the story: its words and the widget its slot draws. */
export interface StoryCard {
  id: string;
  title: string;
  body: string;
  widgetTitle: string;
  content: WidgetContent;
}

/** The story the page tells: the scorecard (My lens, Full lens) or the jobs story (Jobs lens). */
export interface GlanceStory {
  eyebrow: string;
  title: string;
  bottomLineLabel: string;
  bottomLine: string;
  cardsLabel: string;
  cards: StoryCard[];
}

// The read-only widget model each slot draws (R-37: sample data, labelled on the page).
function slotWidget(card: StoryCard): WidgetModel {
  return {
    id: `scorecard-${card.id}`,
    position: { x: 0, y: 0 },
    size: "full",
    title: card.widgetTitle,
    description: "",
    citation: "",
    content: card.content,
    isSample: true,
    hidden: false,
  };
}

// The At a glance scorecard (owner request 2026-12-10): a story of six full screens, not boxes.
// Screen one is the navy hero (eyebrow, title, bottom line, lens); then one screen per thing to
// know, full-bleed and alternating white and pale blue, with the words on one side and the card's
// widget slot (its own div, data-slot) on the other. The slot draws an editor widget body, so the
// same widgets serve the canvas and this page. The words and widgets come in as `story`, so the
// jobs lens tells its own story in the same six screens. Presentational (R-27).
// Contrast: splash on navy 9.2:1, white 16:1; ink-heading on the sky band (#eef7fc) 14.2:1, ink-muted 6.2:1.
export function GlanceScorecard({
  story,
  institution,
  economies,
  allEconomies,
  indicatorsYear,
}: {
  story: GlanceStory;
  /** Set in the Full lens: a last screen of stat cards for all 22 Scorecard indicators. */
  indicatorsYear?: number;
  institution: string;
  economies: string[];
  allEconomies: number;
}) {
  return (
    <div className="flex w-full flex-col [--chart-1:var(--primary)]">
      <section aria-labelledby="scorecard-title" className={cn("journey-band flex flex-col", SCREEN)}>
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 px-6 py-12 sm:px-10">
          <p className="text-xs font-bold tracking-[0.14em] text-splash uppercase">
            {story.eyebrow}
          </p>
          <h1
            id="scorecard-title"
            className="max-w-4xl text-5xl leading-[1.02] font-extrabold tracking-[-0.035em] text-white sm:text-7xl"
          >
            {story.title}
          </h1>
          <div className="flex max-w-3xl flex-col gap-2">
            <h2 className="text-xs font-bold tracking-[0.14em] text-splash uppercase">{story.bottomLineLabel}</h2>
            <p className="text-xl leading-relaxed text-white/90">{story.bottomLine}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-white/15 pt-6">
            <span className="me-1 text-xs font-bold tracking-[0.14em] text-white/80 uppercase">{m.lensLabel}</span>
            <ul className="flex flex-wrap gap-2">
              {(economies.length ? economies : [m.allEconomies(allEconomies)]).map((name) => (
                <li
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white"
                >
                  <Globe2 aria-hidden className="size-3.5 text-splash" />
                  {name}
                </li>
              ))}
              <li className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white">
                <Landmark aria-hidden className="size-3.5 text-splash" />
                {institution}
              </li>
            </ul>
          </div>
        </div>
        <p className="flex items-center justify-center gap-2 pb-6 text-xs font-bold tracking-[0.14em] text-white/80 uppercase">
          {story.cardsLabel}
          <ArrowDown aria-hidden className="size-4 animate-bounce text-splash motion-reduce:animate-none" />
        </p>
      </section>

      <h2 className="sr-only">{story.cardsLabel}</h2>
      {story.cards.map((card, index) => {
        const { id } = card;
        const widget = slotWidget(card);
        const { Body } = getWidgetDefinition(widget.content.kind);
        const tinted = index % 2 === 1;
        // The sample note closes the page: under the last card, or under the indicators when shown.
        const last = indicatorsYear === undefined && index === story.cards.length - 1;
        const headingId = `scorecard-${id}`;
        return (
          <section
            key={id}
            aria-labelledby={headingId}
            className={cn("flex flex-col", SCREEN, tinted ? "bg-[var(--sky)]" : "bg-card")}
          >
            <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-6 py-12 sm:px-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
              <div className="flex flex-col gap-5">
                <p className="flex items-center gap-3 text-sm font-bold tracking-[0.14em] text-ink-muted uppercase">
                  <span className="rounded-full bg-splash px-3 py-1 text-base text-navy">{m.cardNumber(index + 1)}</span>
                  <span id={headingId}>{card.title}</span>
                </p>
                <h3 className="text-3xl leading-tight font-extrabold tracking-[-0.02em] text-ink-heading sm:text-4xl">
                  {card.body}
                </h3>
              </div>
              {/* The section's widget slot: one editor widget, drawn read-only. */}
              <div
                data-slot={id}
                role="group"
                aria-label={card.widgetTitle}
                className={cn(
                  "min-w-0 rounded-3xl p-5",
                  tinted ? "bg-card shadow-[var(--widget-shadow)]" : "bg-tint",
                  // Stats tiles are pale blue themselves: on white they sit on white.
                  !tinted && cardToneFor(widget.content.kind) === "plain" && "bg-card p-0",
                  SLOT_HEIGHT[widget.content.kind]
                )}
              >
                <Body widget={widget} />
              </div>
            </div>
            {last ? (
              <p className="flex flex-wrap items-center justify-center gap-2 px-6 pb-8 text-center text-sm text-ink-muted">
                <span className="rounded-full bg-neutral-bg px-2.5 py-0.5 text-xs font-semibold text-neutral">
                  {m.sampleBadge}
                </span>
                {m.sampleNote}
              </p>
            ) : null}
          </section>
        );
      })}

      {indicatorsYear !== undefined ? (
        <section
          aria-labelledby="scorecard-indicators"
          className={cn("flex flex-col", SCREEN, story.cards.length % 2 === 1 ? "bg-[var(--sky)]" : "bg-card")}
        >
          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-12 sm:px-10">
            <div className="flex max-w-3xl flex-col gap-3">
              <p className="text-sm font-bold tracking-[0.14em] text-ink-muted uppercase">{messages.indicators.eyebrow}</p>
              <h2
                id="scorecard-indicators"
                className="text-3xl leading-tight font-extrabold tracking-[-0.02em] text-ink-heading sm:text-4xl"
              >
                {messages.indicators.title}
              </h2>
              <p className="text-lg leading-relaxed text-ink-muted">
                {messages.indicators.intro(indicatorsYear - 4, indicatorsYear)}
              </p>
            </div>
            <IndicatorDeck year={indicatorsYear} tinted={story.cards.length % 2 === 1} />
          </div>
          <p className="flex flex-wrap items-center justify-center gap-2 px-6 pb-8 text-center text-sm text-ink-muted">
            <span className="rounded-full bg-neutral-bg px-2.5 py-0.5 text-xs font-semibold text-neutral">
              {m.sampleBadge}
            </span>
            {messages.indicators.sampleNote}
          </p>
        </section>
      ) : null}
    </div>
  );
}
