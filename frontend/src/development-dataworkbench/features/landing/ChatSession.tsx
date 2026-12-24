"use client";

import { ArrowUp, Check, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { ReplyText } from "@/development-dataworkbench/features/chat/ReplyText";
import { AssistantLine } from "@/development-dataworkbench/features/generation/AssistantLine";
import { useMotionAllowed } from "@/development-dataworkbench/features/shell/use-reveal";
import { messages } from "@/development-dataworkbench/platform/messages";

import styles from "./chat-session.module.css";

const m = messages.landing.ask;
const ASSISTANT = messages.chatPage.agents["data-assistant"];

// How long each part of the session takes, in milliseconds. PROPOSED (R-35).
const LETTER = 38;
const WORD = 75;
const START = 700;
const BEFORE_SEND = 450;
const THINKING = 1700;
const BEFORE_PRODUCT = 250;
const BEFORE_ADD = 1700;
const AFTER_ADD = 1500;

// When each thing happens, worked out once from the length of the texts.
function schedule() {
  let at = START;
  const turns = m.turns.map(({ question, answer }) => {
    const words = answer.split(" ");
    const typed = at;
    const sent = typed + question.length * LETTER + BEFORE_SEND;
    const replied = sent + THINKING;
    const product = replied + words.length * WORD + BEFORE_PRODUCT;
    const added = product + BEFORE_ADD;
    at = added + AFTER_ADD;
    return { question, words, typed, sent, replied, product, added };
  });
  return { turns, end: at };
}
const { turns: TURNS, end: END } = schedule();

// A chat session that plays by itself (owner request 2026-12-24): a question is typed and sent, the
// assistant works, answers and draws a product, and the product goes into the report; then a second
// question follows. It is drawn from one clock, so it can pause anywhere, and it rests out of view. A
// picture of the chat, not the chat: screen readers get the conversation as text. With less motion asked
// for, the finished conversation shows.
export function ChatSession({ products }: { products: readonly ReactNode[] }) {
  const allowed = useMotionAllowed();
  const [clock, setClock] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState(false);
  const windowRef = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const now = allowed ? clock : END;
  const ended = now >= END;
  const running = allowed && seen && !paused && !ended;

  useEffect(() => {
    const node = windowRef.current;
    if (!allowed || !node) return;
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [allowed]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      // Text needs no more than 30 frames a second. After a gap (another tab), it goes on where it was.
      if (time - last > 30) {
        const step = Math.min(time - last, 120);
        last = time;
        setClock((value) => Math.min(END, value + step));
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);

  // The newest message stays in view, by scrolling the conversation only.
  const steps = TURNS.reduce((n, turn) => n + [turn.sent, turn.replied, turn.product].filter((at) => now >= at).length, 0);
  useEffect(() => {
    const box = list.current;
    box?.scrollTo({ top: box.scrollHeight, behavior: allowed ? "smooth" : "instant" });
  }, [steps, allowed]);

  const typing = TURNS.find((turn) => now >= turn.typed && now < turn.sent);
  const draft = typing ? typing.question.slice(0, Math.floor((now - typing.typed) / LETTER)) : "";
  const ready = typing !== undefined && draft.length === typing.question.length;

  const control = ended ? { label: m.replay, Icon: RotateCcw } : paused ? { label: m.play, Icon: Play } : { label: m.pause, Icon: Pause };
  const press = () => {
    if (ended) setClock(0);
    setPaused(ended ? false : !paused);
  };

  return (
    <figure aria-label={m.example} className={styles.figure}>
      <dl className="sr-only">
        {m.turns.map(({ question, answer }) => (
          <div key={question}><dt>{question}</dt><dd>{answer.replaceAll("**", "")}</dd></div>
        ))}
      </dl>
      <div ref={windowRef} className={styles.window}>
        <div className={styles.bar}>
          <span>{m.windowTitle}</span>
          {allowed ? (
            <button type="button" onClick={press}><control.Icon aria-hidden />{control.label}</button>
          ) : null}
        </div>

        <div ref={list} aria-hidden className={styles.list}>
          {TURNS.map((turn, i) => {
            if (now < turn.sent) return null;
            const words = Math.floor((now - turn.replied) / WORD) + 1;
            const added = now >= turn.added;
            return (
              <div key={turn.question} className={styles.turn}>
                <p className={styles.question}>{turn.question}</p>
                <div className={styles.reply}>
                  <AssistantLine name={ASSISTANT} steps={[]} working={now < turn.replied} />
                  {now >= turn.replied ? <ReplyText text={turn.words.slice(0, words).join(" ")} /> : null}
                  {now >= turn.product ? (
                    <div className={styles.product}>
                      <div className={styles.drawing}>{products[i]}</div>
                      <span className={styles.add} data-added={added || undefined}>
                        {added ? <Check /> : <Plus />}
                        {added ? m.added : m.add}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div aria-hidden className={styles.composer}>
          <p data-empty={!draft || undefined}>
            {draft || messages.chatPage.inputPlaceholder}
            {typing ? <i /> : null}
          </p>
          <span className={styles.send} data-ready={ready || undefined}><ArrowUp /></span>
        </div>
      </div>
    </figure>
  );
}
