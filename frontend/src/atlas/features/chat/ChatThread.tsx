import { ArrowUp, BadgeCheck, Download, Eraser, Square } from "lucide-react";
import { useEffect, useRef } from "react";

import type { Chat, ChatMessage } from "@/atlas/domain/chat";
import { messages } from "@/atlas/platform/messages";
import { useChatStore } from "@/atlas/state/chat-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { FIELD, FOCUS } from "./styles";

const m = messages.chatPage;
const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-success px-2 text-xs font-semibold text-success">
      <BadgeCheck aria-hidden className="size-3" />
      {m.verified}
    </span>
  );
}

function download(chat: Chat) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ note: m.sample, chat }, null, 2)], { type: "application/json" })
  );
  Object.assign(document.createElement("a"), { href: url, download: "chat-transcript.json" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface Props {
  chat: Chat;
  onShowSources: (messageId: string) => void;
  onNotice: (text: string) => void;
  /** The narrow editor sidebar: no document picker in the header, tighter spacing, icon-only Send. */
  compact?: boolean;
}

export function ChatThread({ chat, onShowSources, onNotice, compact = false }: Props) {
  const documents = useChatStore((s) => s.documents);
  const busyChatId = useChatStore((s) => s.busyChatId);
  const { send, stop, retry, setDraft, patchChat, clearMessages } = useChatStore.getState();
  const input = useRef<HTMLTextAreaElement>(null);
  const streaming = busyChatId === chat.id;
  const last = chat.messages.at(-1);

  // Keep the latest message in view by scrolling the thread's own list only: scrollIntoView would
  // also scroll the page around it (the In depth page jumped to Report builder on load).
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [chat.id, chat.messages.length, last?.text]);

  function copy(message: Extract<ChatMessage, { role: "assistant" }>) {
    const text = [message.text, ...message.quotes.map((q) => `"${q.text}" (${q.source})`)].join("\n");
    navigator.clipboard.writeText(text).then(
      () => onNotice(m.copied),
      () => onNotice(m.copyFailed)
    );
  }

  return (
    <>
      {/* The narrow editor sidebar has no title row (owner request 2026-12-09): its header already says
          Chat, and the chat's name, download and clear are in the full view. */}
      {compact ? null : (
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <h2 className="min-w-40 flex-1 truncate text-base font-semibold text-ink-heading">
          {chat.title || m.untitled}
        </h2>
        <select
          aria-label={m.moveLabel}
          className={`${FIELD} max-w-60`}
          value={chat.documentId ?? ""}
          onChange={(e) => patchChat(chat.id, { documentId: e.target.value || null })}
        >
          <option value="">{m.noDocument}</option>
          {documents.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <Button type="button" variant="ghost" size="icon" aria-label={m.download} title={m.download} className={FOCUS} onClick={() => download(chat)}>
          <Download aria-hidden />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label={m.clear} title={m.clear} className={FOCUS} disabled={!chat.messages.length} onClick={() => clearMessages(chat.id)}>
          <Eraser aria-hidden />
        </Button>
      </div>
      )}

      <div ref={list} className={`min-h-0 flex-1 overflow-y-auto ${compact ? "px-3 py-4" : "px-4 py-6"}`}>
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {chat.messages.length === 0 ? (
            compact ? (
              // The narrow sidebar: a short heading and the starting points as a quiet list of cards,
              // in the canvas card style (PROPOSED, R-35).
              <div className="flex flex-col gap-3">
                <div>
                  <p className="text-base font-bold text-ink-heading">{m.welcome}</p>
                  <p className="mt-1 text-sm text-ink-muted">{m.welcomeBody}</p>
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
            <div className="flex flex-col gap-3">
              <p className="text-2xl font-light text-ink-heading">{m.welcome}</p>
              <p className="text-sm text-ink-muted">{m.welcomeBody}</p>
              <div className="flex flex-wrap gap-2">
                {m.prompts.map((p) => (
                  <Button
                    key={p.title}
                    type="button"
                    variant="outline"
                    className={FOCUS}
                    onClick={() => {
                      setDraft(p.text);
                      input.current?.focus();
                    }}
                  >
                    {p.title}
                  </Button>
                ))}
              </div>
            </div>
            )
          ) : null}

          {chat.messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex flex-col items-end gap-1">
                <span className="sr-only">{m.you}</span>
                <p className="max-w-[85%] rounded-2xl rounded-ee-md bg-tint px-4 py-2.5 break-words whitespace-pre-wrap">{message.text}</p>
                <span className="text-xs text-ink-muted">{time.format(message.at)}</span>
              </div>
            ) : (
              <div key={message.id} className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-ink-muted">{message.agent}</p>
                <p>{message.text}</p>
                {message.status === "done"
                  ? message.quotes.map((quote) => (
                      <blockquote key={quote.text} className="border-s-4 border-info-icon bg-tint-hover px-3 py-2 text-sm">
                        <p className="break-words">{quote.text}</p>
                        <footer className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                          {m.sourceLine(quote.source)}
                          {quote.verdict === "verified" ? <VerifiedBadge /> : null}
                        </footer>
                      </blockquote>
                    ))
                  : null}
                {message.status === "streaming" ? null : (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span>
                      {time.format(message.at)} · {message.model}
                      {message.status === "stopped" ? ` · ${m.stoppedNote}` : ""}
                    </span>
                    <Button type="button" variant="ghost" size="sm" className={FOCUS} onClick={() => copy(message)}>
                      {m.copy}
                    </Button>
                    {message.quotes.length ? (
                      <Button type="button" variant="ghost" size="sm" className={FOCUS} onClick={() => onShowSources(message.id)}>
                        {m.sources}
                      </Button>
                    ) : null}
                    {message.id === last?.id ? (
                      <Button type="button" variant="ghost" size="sm" className={FOCUS} disabled={busyChatId !== null} onClick={retry}>
                        {m.retry}
                      </Button>
                    ) : null}
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>

      <p role="status" className="sr-only">
        {last?.role === "assistant" && last.status === "done" ? m.replyReady : ""}
      </p>

      <form
        className={`mx-auto w-full max-w-3xl pb-3 ${compact ? "px-3" : "px-4"}`}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="flex items-end gap-2 rounded-[22px] border border-border bg-card p-1.5 shadow-sm focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/30">
          <Textarea
            ref={input}
            data-chat-input
            aria-label={m.inputLabel}
            aria-describedby="chat-hint"
            placeholder={m.inputPlaceholder}
            className="max-h-48 min-h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
            value={chat.draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              send();
            }}
          />
          {streaming ? (
            // Keys keep React from turning Stop into a submit button during the click.
            <Button
              key="stop"
              type="button"
              variant="outline"
              size={compact ? "icon-lg" : "lg"}
              aria-label={compact ? m.stop : undefined}
              className={`rounded-full ${FOCUS}`}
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
              className={`rounded-full ${FOCUS}`}
              disabled={!chat.draft.trim() || busyChatId !== null}
            >
              <ArrowUp aria-hidden />
              {compact ? null : m.send}
            </Button>
          )}
        </div>
        <p id="chat-hint" className="mt-1.5 px-2 text-xs text-ink-muted">
          <span className={compact ? "sr-only" : undefined}>{m.inputHint} </span>
          {m.sample}
        </p>
      </form>
    </>
  );
}
