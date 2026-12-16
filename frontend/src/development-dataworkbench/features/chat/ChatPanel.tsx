import {
  Bot,
  Library,
  LoaderCircle,
  MessagesSquare,
  PanelLeftClose,
  Search,
  SquarePen,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { UPLOAD_MAX_BYTES, UPLOAD_TYPES, type Chat } from "@/development-dataworkbench/domain/chat";
// The demo's agent tab only: live chat leaves the tab out.
import { CHAT_AGENTS, CHAT_MODELS } from "@/development-dataworkbench/demo/chat";
import { CHAT_LIVE, DOCUMENTS_LIVE } from "@/development-dataworkbench/live/chat-live";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { ChatRow } from "./ChatRow";
import { VerifiedBadge } from "./ChatThread";
import { FIELD, FOCUS } from "./styles";

const m = messages.chatPage;
const SEARCH = "h-10 shrink-0 rounded-xl border-0 bg-ink/[0.06] px-3 shadow-none dark:bg-ink/[0.06]";

export type PanelTab = "chats" | "documents" | "sources" | "agent";

function ChatList({
  onOpen,
  focusSearch,
}: {
  onOpen: () => void;
  focusSearch: number;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  // Search in the rail opens this list with the search field ready to type in.
  useEffect(() => {
    if (focusSearch > 0) searchRef.current?.focus();
  }, [focusSearch]);
  const chats = useChatStore((s) => s.chats);
  const documents = useChatStore((s) => s.documents);
  const [query, setQuery] = useState("");
  const [grouping, setGrouping] = useState<"document" | "recent">("document");
  const needle = query.trim().toLowerCase();
  const found = chats.filter(
    (c) =>
      !needle ||
      [c.title, ...c.messages.map((x) => x.text)].some((t) =>
        t.toLowerCase().includes(needle),
      ),
  );
  const open = found.filter((c) => !c.archived);
  const groups = (
    grouping === "recent"
      ? [
          {
            id: "recent",
            name: m.recent,
            chats: open.toSorted((a, b) => b.updatedAt - a.updatedAt),
          },
        ]
      : [...documents, { id: null, name: m.noDocument }].map((d) => ({
          id: d.id ?? "none",
          name: d.name,
          chats: open.filter((c) => c.documentId === d.id),
        }))
  )
    .concat({
      id: "archived",
      name: m.archived,
      chats: found.filter((c) => c.archived),
    })
    .filter((g) => g.chats.length);

  return (
    <>
      {/* The workspace sidebar's rows: soft pills with no lines round them (owner request 2026-12-12). */}
      <button
        type="button"
        className={`flex w-full items-center gap-3 rounded-xl bg-ink/[0.06] px-3 py-2 text-start text-[0.9375rem] font-semibold text-ink ${FOCUS}`}
        onClick={() => {
          useChatStore.getState().newChat(null);
          onOpen();
        }}
      >
        <SquarePen aria-hidden className="size-5 shrink-0" />
        {m.newChat}
      </button>
      <Input
        ref={searchRef}
        className={SEARCH}
        type="search"
        aria-label={m.searchChats}
        placeholder={m.searchChats}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div role="group" aria-label={m.groupLabel} className="flex gap-1">
        {(["document", "recent"] as const).map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={grouping === value ? "secondary" : "ghost"}
            aria-pressed={grouping === value}
            className={FOCUS}
            onClick={() => setGrouping(value)}
          >
            {value === "document" ? m.byDocument : m.recent}
          </Button>
        ))}
      </div>
      {groups.length === 0 ? (
        <p className="text-sm text-ink-muted">{m.noMatches}</p>
      ) : null}
      {groups.map((group) => (
        <section key={group.id}>
          <h3 className="truncate px-3 text-sm font-medium text-ink-muted">
            {group.name}
          </h3>
          <ul className="mt-1 flex flex-col gap-0.5">
            {group.chats.map((c) => (
              <ChatRow key={c.id} chat={c} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function DocumentList({
  onOpen,
  onNotice,
}: {
  onOpen: () => void;
  onNotice: (text: string) => void;
}) {
  const documents = useChatStore((s) => s.documents);
  const [query, setQuery] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLowerCase();
  const found = documents.filter(
    (d) => !needle || `${d.name} ${d.content}`.toLowerCase().includes(needle),
  );

  // While a file is read, Upload says so and takes no second file (owner request 2026-12-11).
  const [reading, setReading] = useState<string | null>(null);

  // Read in the browser while the documents service is off; sent to the backend once it is live.
  async function upload(picked: File) {
    const type = picked.name.split(".").pop()?.toLowerCase() ?? "";
    if (!UPLOAD_TYPES.includes(type)) return onNotice(m.uploadType);
    if (picked.size > UPLOAD_MAX_BYTES) return onNotice(m.uploadSize);
    // Live: the backend reads the file (F1). It checks the type and size again.
    if (DOCUMENTS_LIVE) {
      setReading(picked.name);
      const sent = await useChatStore.getState().uploadDocument(picked);
      setReading(null);
      if (sent) onNotice(m.live.uploaded(picked.name));
      return;
    }
    let content = "";
    setReading(picked.name);
    try {
      if (type !== "pdf")
        content = (await picked.text())
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 20_000);
    } catch {
      return onNotice(m.uploadFailed);
    } finally {
      setReading(null);
    }
    useChatStore.getState().addDocument({
      id: crypto.randomUUID(),
      name: picked.name,
      type: type.toUpperCase(),
      content,
    });
    onNotice(m.uploaded(picked.name));
  }

  function quote(name: string, content: string) {
    const { chats, activeId, setDraft } = useChatStore.getState();
    const draft = chats.find((c) => c.id === activeId)?.draft ?? "";
    setDraft(
      `${draft ? `${draft}\n\n` : ""}${m.quoted(name, content.slice(0, 220))}`,
    );
    onOpen();
  }

  return (
    <>
      <Button
        type="button"
        className={FOCUS}
        aria-disabled={reading ? true : undefined}
        onClick={() => {
          if (!reading) file.current?.click();
        }}
      >
        {reading ? (
          <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
        ) : (
          <Upload aria-hidden />
        )}
        {reading ? m.reading : m.upload}
      </Button>
      <p role="status" className="sr-only">
        {reading ? m.readingFile(reading) : ""}
      </p>
      <input
        ref={file}
        type="file"
        hidden
        accept={UPLOAD_TYPES.map((t) => `.${t}`).join(",")}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (picked) void upload(picked);
        }}
      />
      <Input
        type="search"
        className={SEARCH}
        aria-label={m.searchDocuments}
        placeholder={m.searchDocuments}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {found.length === 0 ? (
        <p className="text-sm text-ink-muted">{m.noMatches}</p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {found.map((d) => (
          <li
            key={d.id}
            className="rounded-xl bg-card p-3"
          >
            <p className="text-sm font-semibold break-words text-ink-heading">
              {d.name}{" "}
              <span className="font-mono text-xs font-normal text-ink-muted">
                {d.type}
              </span>
            </p>
            <p className="my-1 line-clamp-3 text-xs break-words">
              {d.content || m.notRead}
            </p>
            <div className="flex flex-wrap gap-1">
              {d.content ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className={FOCUS}
                  onClick={() => quote(d.name, d.content)}
                >
                  {m.quote}
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={FOCUS}
                onClick={() => {
                  useChatStore.getState().newChat(d.id);
                  onOpen();
                }}
              >
                {m.chatAbout}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Sources({
  chat,
  messageId,
}: {
  chat: Chat;
  messageId: string | null;
}) {
  const answers = chat.messages.filter(
    (x) => x.role === "assistant" && x.status === "done",
  );
  const answer = answers.find((x) => x.id === messageId) ?? answers.at(-1);
  if (answer?.role !== "assistant" || !answer.quotes.length)
    return <p className="text-sm text-ink-muted">{m.noSources}</p>;
  return (
    <>
      {answer.quotes.map((q) => (
        <div
          key={q.text}
          className="flex flex-col items-start gap-1 rounded-xl bg-card p-3"
        >
          <p className="text-sm break-words">{q.text}</p>
          <p className="text-xs break-words text-ink-muted">
            {CHAT_LIVE ? m.live.sourceLine(q.source) : m.sourceLine(q.source)}
          </p>
          {q.verdict === "verified" ? <VerifiedBadge /> : null}
        </div>
      ))}
      <p className="text-xs text-ink-muted">{CHAT_LIVE ? m.live.sourcesNote : m.sourcesNote}</p>
    </>
  );
}

function AgentSettings() {
  const agent = useChatStore((s) => s.agent);
  const model = useChatStore((s) => s.model);
  const { setAgent, setModel } = useChatStore.getState();
  const field = (
    label: string,
    value: string,
    options: string[],
    set: (v: string) => void,
  ) => (
    <label className="flex flex-col gap-1 text-sm font-semibold text-ink-muted">
      {label}
      <select
        className={`${FIELD} font-normal text-foreground`}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {field(m.agentLabel, agent, CHAT_AGENTS, setAgent)}
      {field(m.modelLabel, model, CHAT_MODELS, setModel)}
      <p className="text-xs text-ink-muted">{m.agentNote}</p>
    </>
  );
}

interface Props {
  chat: Chat;
  tab: PanelTab;
  /** The panel beside the rail is open. */
  shown: boolean;
  sourceId: string | null;
  onTab: (tab: PanelTab) => void;
  onShown: (shown: boolean) => void;
  /** A chat or a document was picked: the conversation comes into view. */
  onOpen: () => void;
  onNotice: (text: string) => void;
}

const RAIL_BUTTON = `flex w-16 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[0.6875rem] leading-tight text-ink-muted hover:bg-ink/[0.06] hover:text-ink ${FOCUS}`;
const PANEL_ID = "chat-sidebar-panel";

// The chat page's left sidebar (owner request 2026-12-11), drawn like the workspace's: a rail of
// buttons (icon over name) and, beside it, the panel of the open one. New chat and Search come
// first; then Chats, Documents, Sources and Agent, each of which opens its panel and, pressed again,
// closes it (aria-expanded says which is open; the open one is also a filled pill and bold, not
// colour alone, R-20). Picking a chat or a document keeps the panel open, so the person can go from
// one to the next (owner request 2026-12-15); its own button closes it. Search opens Chats with its search field focused.
export function ChatPanel({
  chat,
  tab,
  shown,
  sourceId,
  onTab,
  onShown,
  onOpen,
  onNotice,
}: Props) {
  const [focusSearch, setFocusSearch] = useState(0);
  // The agent and model lists are samples with no endpoint behind them, so live chat leaves the tab
  // out: the backend picks both, and each reply shows which it used.
  const tabs: [PanelTab, string, LucideIcon][] = [
    ["chats", m.tabChats, MessagesSquare],
    // Documents is left out of the rail for now (owner request 2026-12-14); DocumentList stays for later.
    ["sources", m.tabSources, Library],
    ...(CHAT_LIVE ? [] : [["agent", m.tabAgent, Bot] as [PanelTab, string, LucideIcon]]),
  ];
  const current = tabs.find(([value]) => value === tab)?.[1];
  const pick = (value: PanelTab) => {
    if (shown && tab === value) {
      onShown(false);
      return;
    }
    onTab(value);
    onShown(true);
  };
  // Closed, the panel hands the focus back to the rail button that opened it.
  const rail = useRef<HTMLElement>(null);
  const close = () => {
    rail.current?.querySelector<HTMLButtonElement>("[aria-expanded=true]")?.focus();
    onShown(false);
  };
  const content =
    "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3";
  return (
    <div className="flex min-h-0 flex-1">
      <nav
        ref={rail}
        aria-label={m.panelLabel}
        className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 py-3"
      >
        <button
          type="button"
          onClick={() => {
            useChatStore.getState().newChat(null);
            onOpen();
          }}
          className={RAIL_BUTTON}
        >
          <SquarePen aria-hidden className="size-5" />
          <span className="w-full truncate text-center">{m.newChat}</span>
        </button>
        <button
          type="button"
          aria-label={m.searchChats}
          onClick={() => {
            onTab("chats");
            onShown(true);
            setFocusSearch((n) => n + 1);
          }}
          className={RAIL_BUTTON}
        >
          <Search aria-hidden className="size-5" />
          <span className="w-full truncate text-center">{m.searchShort}</span>
        </button>
        <span aria-hidden className="my-1 h-px w-10 bg-line" />
        {tabs.map(([value, label, Icon]) => {
          const open = shown && tab === value;
          return (
            <button
              key={value}
              type="button"
              aria-expanded={open}
              aria-controls={open ? PANEL_ID : undefined}
              onClick={() => pick(value)}
              className={`${RAIL_BUTTON} ${open ? "bg-tint font-bold text-ink-heading" : ""}`}
            >
              <Icon aria-hidden className="size-5" />
              <span className="w-full truncate text-center">{label}</span>
            </button>
          );
        })}
      </nav>
      {shown ? (
        <section
          id={PANEL_ID}
          aria-labelledby={`${PANEL_ID}-title`}
          className="flex min-h-0 w-72 min-w-0 flex-1 flex-col border-s border-line lg:flex-none"
        >
          <div className="flex items-center justify-between gap-2 ps-4 pe-2 pt-2.5 pb-1">
            <h2 id={`${PANEL_ID}-title`} className="text-[0.9375rem] font-bold text-ink-heading">
              {current}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={m.closePanel(current ?? "")}
              title={m.closePanel(current ?? "")}
              className={`rounded-full ${FOCUS}`}
              onClick={close}
            >
              <PanelLeftClose aria-hidden />
            </Button>
          </div>
          <div className={content}>
            {tab === "chats" ? (
              <ChatList onOpen={onOpen} focusSearch={focusSearch} />
            ) : tab === "documents" ? (
              <DocumentList onOpen={onOpen} onNotice={onNotice} />
            ) : tab === "sources" ? (
              <Sources chat={chat} messageId={sourceId} />
            ) : (
              <AgentSettings />
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
