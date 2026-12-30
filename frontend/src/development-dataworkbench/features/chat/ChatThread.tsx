import { ArrowUp, BadgeCheck, Square } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { nextFor, replyParts } from "@/development-dataworkbench/domain/reply-parts";
import type { Chat, ChatMessage } from "@/development-dataworkbench/domain/chat";
import { AccentText } from "@/development-dataworkbench/features/shell/AccentText";
import { CHAT_LIVE } from "@/development-dataworkbench/live/chat-live";
import { shortModelName } from "@/development-dataworkbench/domain/model-name";
import { messages } from "@/development-dataworkbench/platform/messages";
import { exportChat } from "@/development-dataworkbench/services";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { AssistantLine } from "@/development-dataworkbench/features/generation/AssistantLine";
import { useLive } from "@/development-dataworkbench/live/backend";

import { AnswerWidgets, ReportActions } from "./AnswerWidgets";
import { GuidedOffer } from "./GuidedOffer";
import { ProposedChanges } from "./ProposedChanges";
import { QuestionChoices } from "./QuestionChoices";
import { ReplyFooter } from "./ReplyFooter";
import { ReplyText } from "./ReplyText";
import { FOCUS } from "./styles";

const m = messages.chatPage;
const time = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-success px-2 text-xs font-semibold text-success">
      <BadgeCheck aria-hidden className="size-3" />
      {CHAT_LIVE ? m.live.verified : m.verified}
    </span>
  );
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Saves the chat. Called from the chat row's menu in the chat page sidebar. Live, the API writes the
 *  transcript (H9); otherwise the browser saves the simulated chat as JSON. */
export function downloadChat(chat: Chat) {
  if (CHAT_LIVE && chat.remoteId) {
    void exportChat(chat.remoteId, "md").then(
      (blob) => save(blob, "chat-transcript.md"),
      () => useChatStore.setState({ notice: m.live.actionFailed }),
    );
    return;
  }
  save(
    new Blob([JSON.stringify({ note: m.sample, chat }, null, 2)], { type: "application/json" }),
    "chat-transcript.json",
  );
}

type Reply = Extract<ChatMessage, { role: "assistant" }>;

/** Which model wrote a reply, or why none did. */
function modelOf({ model, modelNote }: Reply): string | undefined {
  if (!model) return undefined;
  const why = model === "rules" && modelNote ? m.modelNotes[modelNote] : undefined;
  return `${m.models[model] ?? shortModelName(model)}${why ? `: ${why}` : ""}`;
}

/** What stands above and under the widgets of a reply. */
const partsOf = ({ text, widgets, fields, status, closing }: Reply) => replyParts(text, widgets, fields, status !== "streaming", closing);

/** The most requests offered after a reply. PROPOSED (R-35). */
const MAX_NEXT = 4;

/** What can be asked next: what the assistant suggests, then other views of the data it answered with. */
function nextRequests({ status, suggestions = [], widgets, fields }: Reply): string[] {
  if (status !== "done") return [];
  return [...new Set([...suggestions, ...(widgets ? nextFor(widgets, fields) : [])])].slice(0, MAX_NEXT);
}

interface Props {
  chat: Chat;
  onShowSources: (messageId: string) => void;
  onNotice: (text: string) => void;
  /** The narrow editor sidebar: no document picker in the header, tighter spacing, icon-only Send. */
  compact?: boolean;
  /** On the canvas: the way to the guided approach. Left out, an empty chat there does not offer it. */
  onGuided?: () => void;
}

export function ChatThread({
  chat,
  onShowSources,
  onNotice,
  compact = false,
  onGuided,
}: Props) {
  const busyChatId = useChatStore((s) => s.busyChatId);
  const { send, stop, retry, setDraft } = useChatStore.getState();
  const reportOpen = useChatStore((s) => s.reportOpen);
  // The steps of the guided report this chat is about, while it is made.
  const making = useLive((s) => (chat.preparing ? s.building?.steps : undefined));
  const reportCreated = useRequestStore((s) => s.created);
  const post = (text?: string) => send(text, compact || reportOpen);
  const input = useRef<HTMLTextAreaElement>(null);
  const streaming = busyChatId === chat.id;
  const last = chat.messages.at(-1);
  const empty = chat.messages.length === 0;
  // The first question is sent and its answer has no words yet.
  const waiting = !compact && streaming && chat.messages.length <= 2 && !(last?.role === "assistant" && last.text);
  // A new chat on the chat page: the welcome and the chat box sit together in the middle of the
  // screen (owner request 2026-12-11). The box stays there while the first answer is prepared, and
  // drops to the bottom when its words arrive (owner request 2026-12-15).
  const centred = !compact && (empty || waiting);
  const note = CHAT_LIVE ? m.live.note : m.sample;

  const answered = last?.role === "assistant" && last.status === "done" && (last.widgets?.length ?? 0) > 0;
  // Keep the latest message in view by scrolling the thread's own list only: scrollIntoView would
  // also scroll the page around it (the In depth page jumped to Report builder on load).
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = list.current;
    if (!box) return;
    // An answer with widgets is taller than the window: it is read from its start.
    const answer = answered ? box.querySelector("[data-last-reply]") : null;
    box.scrollTop = answer
      ? box.scrollTop + answer.getBoundingClientRect().top - box.getBoundingClientRect().top - 16
      : box.scrollHeight;
  }, [chat.id, chat.messages.length, last?.text, answered]);

  // The conversation's scrollbar takes room that the message box does not lose. The box leaves the same room,
  // so that the two line up (owner request 2026-12-24).
  const [scrollbar, setScrollbar] = useState(0);
  useEffect(() => {
    const box = list.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setScrollbar(box.offsetWidth - box.clientWidth));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // The box glides to its new place, for people who have not asked for less motion.
  const form = useRef<HTMLFormElement>(null);
  const place = useRef<{ chat: string; centred: boolean; top: number } | null>(null);
  useLayoutEffect(() => {
    const box = form.current;
    if (!box) return;
    const top = box.getBoundingClientRect().top;
    const from = place.current;
    place.current = { chat: chat.id, centred, top };
    if (!from?.centred || centred || from.chat !== chat.id || empty) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    box.animate([{ transform: `translateY(${from.top - top}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  });

  // A chosen suggestion is sent as the person's message. Its button goes away, so focus moves to the
  // message box.
  function answer(text: string) {
    post(text);
    input.current?.focus();
  }

  function copy(message: Reply) {
    const { intro, explanation, closing } = partsOf(message);
    const text = [
      ...[intro, explanation, closing].filter(Boolean).map((part) => part.replaceAll("**", "")),
      ...message.quotes.map((q) => `"${q.text}" (${q.source})`),
    ].join("\n\n");
    navigator.clipboard.writeText(text).then(
      () => onNotice(m.copied),
      () => onNotice(m.copyFailed),
    );
  }

  return (
    <>
      {/* No title bar above the conversation (owner request 2026-12-11): the chat's name is in the
          sidebar, Download and Clear are in its row's menu, and the document picker sits under the
          chat box. */}
      <div
        className={`flex min-h-0 flex-1 flex-col ${centred ? "justify-center-safe overflow-y-auto pb-[6vh]" : ""}`}
      >
        <div
          ref={list}
          className={`relative ${centred ? "flex-none" : "min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"} ${compact ? "px-3 py-4" : centred ? "px-4 pb-8" : "px-4 pt-6 pb-6"}`}
        >
          {/* 60rem wide, up from 48rem (reviewer feedback 2026-12-12, PROPOSED R-35). */}
          <div
            className={
              centred
                ? "mx-auto grid max-w-[45rem] [&>*]:[grid-area:1/1]"
                : "mx-auto flex max-w-[60rem] flex-col gap-6"
            }
          >
            {empty || waiting ? (
              compact ? (
                // The narrow sidebar: a short heading and the starting points as a quiet list of cards,
                // in the canvas card style (PROPOSED, R-35).
                <div className="flex flex-col gap-3">
                  <div>
                    <p className="text-base font-bold text-ink-heading">
                      {m.welcome}
                    </p>
                    <p className="mt-1 text-sm text-ink-muted">
                      {reportCreated ? m.report.beside : m.welcomeBody}
                    </p>
                  </div>
                  <ul className="flex flex-col gap-2">
                    {m.prompts.map((p) => (
                      <li key={p.title}>
                        <button
                          type="button"
                          className={`w-full rounded-button bg-card px-3 py-2.5 text-start text-sm font-semibold text-ink-heading transition-colors hover:bg-tint ${FOCUS}`}
                          onClick={() => {
                            setDraft(p.text);
                            input.current?.focus();
                          }}
                        >
                          {p.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {onGuided ? <GuidedOffer onStart={onGuided} /> : null}
                </div>
              ) : (
                // Layout B (owner request 2026-12-15): the landing hero's light headline and one line
                // of text, with no globe. The message box comes next, then the starting points.
                // While the first answer is prepared it stays as an unseen spacer, so the box does not move.
                <div aria-hidden={waiting || undefined} className={`flex flex-col items-center text-center ${waiting ? "invisible" : ""}`}>
                  <p className="max-w-[13em] text-[clamp(2.25rem,4.4vw,3.5rem)] leading-[1.02] font-normal tracking-[-0.055em] text-balance text-ink-heading">
                    <AccentText text={m.welcome} accent={m.welcomeAccent} />
                  </p>
                  <p className="mt-4 max-w-[38rem] text-base text-pretty text-ink-muted sm:text-[1.0625rem]">{m.welcomeBody}</p>
                </div>
              )
            ) : null}

            <div className={empty ? "hidden" : waiting ? "flex flex-col justify-end gap-6" : "contents"}>
            {chat.messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className="flex flex-col items-end gap-1">
                  <span className="sr-only">{m.you}</span>
                  <p
                    className={`max-w-[85%] rounded-2xl rounded-ee-md px-4 py-2.5 break-words whitespace-pre-wrap ${compact ? "bg-tint" : "bg-card"}`}
                  >
                    {message.text}
                  </p>
                  <span className="text-xs text-ink-muted">
                    {time.format(message.at)}
                  </span>
                </div>
              ) : (
                // A reply is plain text on the page, with no card round it, as in Claude and ChatGPT
                // (reviewer feedback 2026-12-12).
                <div
                  key={message.id}
                  data-last-reply={message.id === last?.id || undefined}
                  className="flex flex-col gap-2"
                >
                  {/* The robot, a word for what it does, and the steps behind a button (owner request 2026-12-22). */}
                  <AssistantLine
                    name={m.agents[message.agent] ?? m.agents["data-assistant"]}
                    steps={(message.status === "streaming" ? making : undefined) ?? message.steps ?? []}
                    working={message.status === "streaming"}
                    aside={`${time.format(message.at)}${message.status === "stopped" ? ` · ${m.stoppedNote}` : ""}`}
                    model={message.status === "streaming" ? undefined : modelOf(message)}
                  />
                  {partsOf(message).intro ? <ReplyText text={partsOf(message).intro} /> : null}
                  {message.status === "done"
                    ? message.quotes.map((quote) => (
                        <blockquote
                          key={quote.text}
                          className="border-s-4 border-info-icon bg-tint-hover px-3 py-2 text-sm"
                        >
                          <p className="break-words">{quote.text}</p>
                          <footer className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                            {CHAT_LIVE ? m.live.sourceLine(quote.source) : m.sourceLine(quote.source)}
                            {quote.verdict === "verified" ? (
                              <VerifiedBadge />
                            ) : null}
                          </footer>
                        </blockquote>
                      ))
                    : null}
                  {/* The answer's data as widgets; each goes into a report when the person says so (owner
                      request 2026-12-12). */}
                  {message.status === "done" && message.widgets && message.fields ? (
                    <AnswerWidgets
                      chatId={chat.id}
                      messageId={message.id}
                      widgets={message.widgets}
                      fields={message.fields}
                      added={message.added}
                      compact={compact}
                    />
                  ) : null}
                  {partsOf(message).explanation ? (
                    <div className="mt-3 flex flex-col gap-1.5">
                      <h3 className="font-bold text-ink-heading">{m.answer.explanation}</h3>
                      <ReplyText text={partsOf(message).explanation} />
                    </div>
                  ) : null}
                  {partsOf(message).closing ? (
                    <div className="mt-1">
                      <ReplyText text={partsOf(message).closing} />
                    </div>
                  ) : null}
                  {message.status === "done" && message.changes?.length ? (
                    <ProposedChanges changes={message.changes} reportId={chat.reportId ?? null} compact={compact} />
                  ) : null}
                  {message.status === "done" && message.report ? (
                    <ReportActions compact={compact} edit={message.report === "edit"} />
                  ) : null}
                  {message.status === "done" && message.question && message.id === last?.id ? (
                    <QuestionChoices
                      question={message.question}
                      onAnswer={answer}
                    />
                  ) : null}
                  {message.status === "streaming" ? null : (
                    <ReplyFooter
                      suggestions={message.id === last?.id ? nextRequests(message) : []}
                      onSuggestion={answer}
                      onCopy={() => copy(message)}
                      onSources={message.quotes.length > 0 ? () => onShowSources(message.id) : undefined}
                      // What the report assistant says of the report would come out the same.
                      onRetry={message.id === last?.id && !(message.agent === "report-assistant" && message.status === "done") ? retry : undefined}
                      retryDisabled={busyChatId !== null}
                    />
                  )}
                </div>
              ),
            )}
            </div>
          </div>
        </div>

        <p role="status" className="sr-only">
          {last?.role === "assistant" && last.status === "done"
            ? m.replyReady
            : ""}
        </p>

        <div className="shrink-0" style={{ paddingInlineEnd: centred ? 0 : scrollbar }}>
          <form
            ref={form}
            className={`mx-auto w-full ${compact ? "max-w-[62rem] px-3 pb-3" : centred ? "max-w-[47rem] px-4" : "max-w-[62rem] px-4 pb-3"}`}
            onSubmit={(e) => {
              e.preventDefault();
              post();
            }}
          >
            {/* On the chat page the message has the box's full width, with the hint and Send under it
                (layout B); the narrow sidebar keeps them on one line. */}
            <div
              className={`flex border bg-card focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/30 ${compact ? "items-end gap-2 rounded-md border-border p-1.5 shadow-sm" : "chat-shadow flex-col rounded-2xl border-line p-2"}`}
            >
              <Textarea
                ref={input}
                data-chat-input
                aria-label={m.inputLabel}
                aria-describedby="chat-hint"
                placeholder={m.inputPlaceholder}
                className={`max-h-48 min-h-11 border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent ${compact ? "" : `resize-none text-base md:text-base ${centred ? "min-h-16" : ""}`}`}
                value={chat.draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key !== "Enter" ||
                    e.shiftKey ||
                    e.nativeEvent.isComposing
                  )
                    return;
                  e.preventDefault();
                  post();
                }}
              />
              <div className={compact ? "contents" : "flex items-center justify-between gap-3 ps-2.5"}>
                {compact ? null : <span aria-hidden className="text-xs text-ink-muted">{m.inputHint}</span>}
                {streaming ? (
                  // Keys keep React from turning Stop into a submit button during the click.
                  <Button
                    key="stop"
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    aria-label={m.stop}
                    title={m.stop}
                    className={`rounded-button ${FOCUS}`}
                    onClick={stop}
                  >
                    <Square aria-hidden />
                  </Button>
                ) : (
                  <Button
                    key="send"
                    type="submit"
                    size="icon-lg"
                    aria-label={m.send}
                    title={m.send}
                    className={`rounded-button ${FOCUS}`}
                    disabled={!chat.draft.trim() || busyChatId !== null || chat.preparing}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                )}
              </div>
            </div>
            {/* The document picker under the message box is left out for now (owner request 2026-12-14). */}
            <p id="chat-hint" className={centred ? "sr-only" : `mt-1.5 px-2 text-xs text-ink-muted ${compact ? "" : "text-center"}`}>
              <span className="sr-only">{m.inputHint} </span>
              {chat.preparing ? m.makingHint : note}
            </p>
          </form>
        </div>

        {centred ? (
          <div aria-hidden={waiting || undefined} className={`flex shrink-0 flex-col items-center gap-5 px-4 pt-4 ${waiting ? "invisible" : ""}`}>
            <div className="flex flex-wrap justify-center gap-2">
              {m.prompts.map((p) => (
                <Button
                  key={p.title}
                  type="button"
                  variant="outline"
                  className={`h-9 rounded-button border-line bg-transparent px-4 font-normal shadow-none hover:bg-card ${FOCUS}`}
                  onClick={() => {
                    setDraft(p.text);
                    input.current?.focus();
                  }}
                >
                  {p.title}
                </Button>
              ))}
            </div>
            <GuidedOffer />
            {/* The message box already reads this out as its description. */}
            <p aria-hidden className="text-center text-xs text-ink-muted">{note}</p>
          </div>
        ) : null}
      </div>
    </>
  );
}
