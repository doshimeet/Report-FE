import { ArrowUp, BadgeCheck, Square } from "lucide-react";
import { useEffect, useLayoutEffect, useRef } from "react";

import type { Chat, ChatMessage } from "@/development-dataworkbench/domain/chat";
import { AccentText } from "@/development-dataworkbench/features/shell/AccentText";
import { CHAT_LIVE } from "@/development-dataworkbench/live/chat-live";
import { messages } from "@/development-dataworkbench/platform/messages";
import { exportChat } from "@/development-dataworkbench/services";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { StepLog } from "@/development-dataworkbench/features/generation/StepLog";
import { StepSummary } from "@/development-dataworkbench/features/generation/StepSummary";
import { useLive } from "@/development-dataworkbench/live/backend";

import { AnswerWidgets, ReportActions } from "./AnswerWidgets";
import { ProposedChanges } from "./ProposedChanges";
import { QuestionChoices } from "./QuestionChoices";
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

interface Props {
  chat: Chat;
  onShowSources: (messageId: string) => void;
  onNotice: (text: string) => void;
  /** The narrow editor sidebar: no document picker in the header, tighter spacing, icon-only Send. */
  compact?: boolean;
}

export function ChatThread({
  chat,
  onShowSources,
  onNotice,
  compact = false,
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

  function copy(message: Extract<ChatMessage, { role: "assistant" }>) {
    const text = [
      message.text.replaceAll("**", ""),
      ...message.quotes.map((q) => `"${q.text}" (${q.source})`),
    ].join("\n");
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
          className={`${centred ? "flex-none" : "min-h-0 flex-1 overflow-y-auto"} ${compact ? "px-3 py-4" : centred ? "px-4 pb-8" : "px-4 pt-6 pb-6"}`}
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
                          className={`w-full rounded-xl bg-card px-3 py-2.5 text-start text-sm font-semibold text-ink-heading transition-colors hover:bg-tint ${FOCUS}`}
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
                  {message.agent ? (
                    <p className="text-sm font-semibold text-ink-muted">
                      {m.agents[message.agent] ?? message.agent}
                    </p>
                  ) : null}
                  {/* Until the first words arrive, the reply says it is being written (owner
                      request 2026-12-11): three dots that pulse under motion-safe, and the words.
                      The finished reply is announced by the status below (R-19). */}
                  {message.status === "streaming" && !message.text ? (
                    <>
                      <p className="flex items-center gap-2 text-sm text-ink-muted">
                        <span aria-hidden className="flex gap-1">
                          <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
                          <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse [animation-delay:150ms]" />
                          <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse [animation-delay:300ms]" />
                        </span>
                        {chat.preparing ? m.making : m.writing}
                      </p>
                      {/* What the API does, as it does it (owner request 2026-12-21). */}
                      {(making ?? message.steps)?.length ? <StepLog steps={making ?? message.steps ?? []} className="mt-1" /> : null}
                    </>
                  ) : (
                    <ReplyText text={message.text} />
                  )}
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
                  {message.status === "done" && message.changes?.length ? (
                    <ProposedChanges changes={message.changes} reportId={chat.reportId ?? null} compact={compact} />
                  ) : null}
                  {message.status === "done" && message.suggestions?.length && message.id === last?.id ? (
                    <div role="group" aria-label={m.suggestionsLabel} className="flex flex-col items-start gap-1.5">
                      {message.suggestions.map((text) => (
                        <Button
                          key={text}
                          type="button"
                          variant="outline"
                          size="sm"
                          className={`h-auto min-h-8 max-w-full justify-start rounded-[6px] bg-card py-1 text-start leading-5 font-normal whitespace-normal pointer-coarse:min-h-11 ${FOCUS}`}
                          onClick={() => answer(text)}
                        >
                          {text}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                  {message.status === "done" && message.steps?.length ? <StepSummary steps={message.steps} /> : null}
                  {message.status === "done" && message.report ? (
                    <ReportActions compact={compact} edit={message.report === "edit"} />
                  ) : null}
                  {message.status === "done" && message.widgets && message.id === last?.id ? (
                    <div role="group" aria-label={m.answer.followUps} className="flex flex-wrap items-center gap-2">
                      <span aria-hidden className="text-xs text-ink-muted">
                        {m.answer.followUps}
                      </span>
                      {m.answer.prompts.map((text) => (
                        <Button
                          key={text}
                          type="button"
                          variant="outline"
                          size="sm"
                          className={`rounded-full bg-card ${FOCUS}`}
                          onClick={() => answer(text)}
                        >
                          {text}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                  {message.status === "done" && message.question && message.id === last?.id ? (
                    <QuestionChoices
                      question={message.question}
                      onAnswer={answer}
                    />
                  ) : null}
                  {message.status === "streaming" ? null : (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span>
                        {time.format(message.at)}
                        {message.model ? ` · ${m.models[message.model] ?? message.model}` : ""}
                        {message.status === "stopped"
                          ? ` · ${m.stoppedNote}`
                          : ""}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className={FOCUS}
                        onClick={() => copy(message)}
                      >
                        {m.copy}
                      </Button>
                      {message.quotes.length ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className={FOCUS}
                          onClick={() => onShowSources(message.id)}
                        >
                          {m.sources}
                        </Button>
                      ) : null}
                      {/* What the report assistant says of the report would come out the same. */}
                      {message.id === last?.id && !(message.agent === "report-assistant" && message.status === "done") ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className={FOCUS}
                          disabled={busyChatId !== null}
                          onClick={retry}
                        >
                          {m.retry}
                        </Button>
                      ) : null}
                    </div>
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

        <form
          ref={form}
          className={`mx-auto w-full shrink-0 ${compact ? "max-w-[62rem] px-3 pb-3" : centred ? "max-w-[47rem] px-4" : "max-w-[62rem] px-4 pb-3"}`}
          onSubmit={(e) => {
            e.preventDefault();
            post();
          }}
        >
          {/* On the chat page the message has the box's full width, with the hint and Send under it
              (layout B); the narrow sidebar keeps them on one line. */}
          <div
            className={`flex border bg-card focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/30 ${compact ? "items-end gap-2 rounded-[22px] border-border p-1.5 shadow-sm" : "chat-shadow flex-col rounded-2xl border-line p-2"}`}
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
                  size={compact ? "icon-lg" : "lg"}
                  aria-label={compact ? m.stop : undefined}
                  className={`rounded-full ${compact ? "" : "h-9 px-4 font-medium"} ${FOCUS}`}
                  onClick={stop}
                >
                  <Square aria-hidden />
                  {compact ? null : m.stop}
                </Button>
              ) : (
                <Button
                  key="send"
                  type="submit"
                  size={compact ? "icon-lg" : "lg"}
                  aria-label={compact ? m.send : undefined}
                  className={`rounded-full ${compact ? "" : "h-9 px-4 font-medium"} ${FOCUS}`}
                  disabled={!chat.draft.trim() || busyChatId !== null || chat.preparing}
                >
                  <ArrowUp aria-hidden />
                  {compact ? null : m.send}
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

        {centred ? (
          <div aria-hidden={waiting || undefined} className={`flex shrink-0 flex-col items-center gap-5 px-4 pt-4 ${waiting ? "invisible" : ""}`}>
            <div className="flex flex-wrap justify-center gap-2">
              {m.prompts.map((p) => (
                <Button
                  key={p.title}
                  type="button"
                  variant="outline"
                  className={`h-9 rounded-full border-line bg-transparent px-4 font-normal shadow-none hover:bg-card ${FOCUS}`}
                  onClick={() => {
                    setDraft(p.text);
                    input.current?.focus();
                  }}
                >
                  {p.title}
                </Button>
              ))}
            </div>
            {/* The message box already reads this out as its description. */}
            <p aria-hidden className="text-center text-xs text-ink-muted">{note}</p>
          </div>
        ) : null}
      </div>
    </>
  );
}
