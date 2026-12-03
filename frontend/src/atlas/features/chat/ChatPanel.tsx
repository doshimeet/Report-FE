import { Plus, Upload } from "lucide-react";
import { Tabs } from "radix-ui";
import { useRef, useState } from "react";

import { CHAT_AGENTS, CHAT_MODELS, UPLOAD_MAX_BYTES, UPLOAD_TYPES, type Chat } from "@/atlas/domain/chat";
import { messages } from "@/atlas/platform/messages";
import { useChatStore } from "@/atlas/state/chat-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { VerifiedBadge } from "./ChatThread";
import { FIELD, FOCUS } from "./styles";

const m = messages.chatPage;

export type PanelTab = "chats" | "documents" | "sources" | "agent";

function ChatRow({ chat, onOpen }: { chat: Chat; onOpen: () => void }) {
  const active = useChatStore((s) => s.activeId === chat.id);
  const { select, patchChat, deleteChat } = useChatStore.getState();
  const [title, setTitle] = useState<string | null>(null);
  const name = chat.title || m.untitled;
  const action = (label: string, run: () => void) => (
    <Button type="button" variant="ghost" size="xs" aria-label={m.actionFor(label, name)} className={FOCUS} onClick={run}>
      {label}
    </Button>
  );

  if (title !== null)
    return (
      <li>
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) patchChat(chat.id, { title: title.trim() });
            setTitle(null);
          }}
        >
          <Input autoFocus aria-label={m.renameLabel} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
          <Button type="submit" size="sm" className={FOCUS}>
            {m.save}
          </Button>
          <Button type="button" size="sm" variant="ghost" className={FOCUS} onClick={() => setTitle(null)}>
            {m.cancel}
          </Button>
        </form>
      </li>
    );

  return (
    <li className={`rounded-sm border-s-4 ${active ? "border-primary bg-tint" : "border-transparent"}`}>
      <button
        type="button"
        aria-current={active ? "true" : undefined}
        className={`block w-full px-2 pt-1 text-start ${FOCUS}`}
        onClick={() => {
          select(chat.id);
          onOpen();
        }}
      >
        <span className={`block truncate text-sm ${active ? "font-semibold text-ink-heading" : ""}`}>{name}</span>
        <span className="block text-xs text-ink-muted">{m.messageCount(chat.messages.length)}</span>
      </button>
      <div className="flex px-1">
        {action(m.rename, () => setTitle(chat.title))}
        {action(chat.archived ? m.restore : m.archive, () => patchChat(chat.id, { archived: !chat.archived }))}
        {action(m.remove, () => deleteChat(chat.id))}
      </div>
    </li>
  );
}

function ChatList({ onOpen }: { onOpen: () => void }) {
  const chats = useChatStore((s) => s.chats);
  const documents = useChatStore((s) => s.documents);
  const [query, setQuery] = useState("");
  const [grouping, setGrouping] = useState<"document" | "recent">("document");
  const needle = query.trim().toLowerCase();
  const found = chats.filter(
    (c) => !needle || [c.title, ...c.messages.map((x) => x.text)].some((t) => t.toLowerCase().includes(needle))
  );
  const open = found.filter((c) => !c.archived);
  const groups = (
    grouping === "recent"
      ? [{ id: "recent", name: m.recent, chats: open.toSorted((a, b) => b.updatedAt - a.updatedAt) }]
      : [...documents, { id: null, name: m.noDocument }].map((d) => ({
          id: d.id ?? "none",
          name: d.name,
          chats: open.filter((c) => c.documentId === d.id),
        }))
  )
    .concat({ id: "archived", name: m.archived, chats: found.filter((c) => c.archived) })
    .filter((g) => g.chats.length);

  return (
    <>
      <Button type="button" className={FOCUS} onClick={() => { useChatStore.getState().newChat(null); onOpen(); }}>
        <Plus aria-hidden />
        {m.newChat}
      </Button>
      <Input type="search" aria-label={m.searchChats} placeholder={m.searchChats} value={query} onChange={(e) => setQuery(e.target.value)} />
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
      {groups.length === 0 ? <p className="text-sm text-ink-muted">{m.noMatches}</p> : null}
      {groups.map((group) => (
        <section key={group.id}>
          <h3 className="truncate text-xs font-semibold text-ink-heading">{group.name}</h3>
          <ul className="mt-1 flex flex-col gap-1">
            {group.chats.map((c) => (
              <ChatRow key={c.id} chat={c} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function DocumentList({ onOpen, onNotice }: { onOpen: () => void; onNotice: (text: string) => void }) {
  const documents = useChatStore((s) => s.documents);
  const [query, setQuery] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLowerCase();
  const found = documents.filter((d) => !needle || `${d.name} ${d.content}`.toLowerCase().includes(needle));

  // Read in the browser for now. The real upload goes through a service once it exists.
  async function upload(picked: File) {
    const type = picked.name.split(".").pop()?.toLowerCase() ?? "";
    if (!UPLOAD_TYPES.includes(type)) return onNotice(m.uploadType);
    if (picked.size > UPLOAD_MAX_BYTES) return onNotice(m.uploadSize);
    let content = "";
    try {
      if (type !== "pdf") content = (await picked.text()).replace(/\s+/g, " ").trim().slice(0, 20_000);
    } catch {
      return onNotice(m.uploadFailed);
    }
    useChatStore.getState().addDocument({ id: crypto.randomUUID(), name: picked.name, type: type.toUpperCase(), content });
    onNotice(m.uploaded(picked.name));
  }

  function quote(name: string, content: string) {
    const { chats, activeId, setDraft } = useChatStore.getState();
    const draft = chats.find((c) => c.id === activeId)?.draft ?? "";
    setDraft(`${draft ? `${draft}\n\n` : ""}${m.quoted(name, content.slice(0, 220))}`);
    onOpen();
  }

  return (
    <>
      <Button type="button" className={FOCUS} onClick={() => file.current?.click()}>
        <Upload aria-hidden />
        {m.upload}
      </Button>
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
      <Input type="search" aria-label={m.searchDocuments} placeholder={m.searchDocuments} value={query} onChange={(e) => setQuery(e.target.value)} />
      {found.length === 0 ? <p className="text-sm text-ink-muted">{m.noMatches}</p> : null}
      <ul className="flex flex-col gap-2">
        {found.map((d) => (
          <li key={d.id} className="rounded-sm border border-border bg-card p-3">
            <p className="text-sm font-semibold break-words text-ink-heading">
              {d.name} <span className="font-mono text-xs font-normal text-ink-muted">{d.type}</span>
            </p>
            <p className="my-1 line-clamp-3 text-xs break-words">{d.content || m.notRead}</p>
            <div className="flex flex-wrap gap-1">
              {d.content ? (
                <Button type="button" size="sm" variant="outline" className={FOCUS} onClick={() => quote(d.name, d.content)}>
                  {m.quote}
                </Button>
              ) : null}
              <Button type="button" size="sm" variant="outline" className={FOCUS} onClick={() => { useChatStore.getState().newChat(d.id); onOpen(); }}>
                {m.chatAbout}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Sources({ chat, messageId }: { chat: Chat; messageId: string | null }) {
  const answers = chat.messages.filter((x) => x.role === "assistant" && x.status === "done");
  const answer = answers.find((x) => x.id === messageId) ?? answers.at(-1);
  if (answer?.role !== "assistant" || !answer.quotes.length)
    return <p className="text-sm text-ink-muted">{m.noSources}</p>;
  return (
    <>
      {answer.quotes.map((q) => (
        <div key={q.text} className="flex flex-col items-start gap-1 rounded-sm border border-border bg-card p-3">
          <p className="text-sm break-words">{q.text}</p>
          <p className="text-xs break-words text-ink-muted">{m.sourceLine(q.source)}</p>
          {q.verdict === "verified" ? <VerifiedBadge /> : null}
        </div>
      ))}
      <p className="text-xs text-ink-muted">{m.sourcesNote}</p>
    </>
  );
}

function AgentSettings() {
  const agent = useChatStore((s) => s.agent);
  const model = useChatStore((s) => s.model);
  const { setAgent, setModel } = useChatStore.getState();
  const field = (label: string, value: string, options: string[], set: (v: string) => void) => (
    <label className="flex flex-col gap-1 text-sm font-semibold text-ink-muted">
      {label}
      <select className={`${FIELD} font-normal text-foreground`} value={value} onChange={(e) => set(e.target.value)}>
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
  sourceId: string | null;
  onTab: (tab: PanelTab) => void;
  /** Brings the conversation into view on narrow screens. */
  onOpen: () => void;
  onNotice: (text: string) => void;
}

export function ChatPanel({ chat, tab, sourceId, onTab, onOpen, onNotice }: Props) {
  const tabs: [PanelTab, string][] = [
    ["chats", m.tabChats],
    ["documents", m.tabDocuments],
    ["sources", m.tabSources],
    ["agent", m.tabAgent],
  ];
  const content = "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 data-[state=inactive]:hidden";
  return (
    <Tabs.Root value={tab} onValueChange={(v) => onTab(v as PanelTab)} className="flex min-h-0 flex-1 flex-col">
      <Tabs.List aria-label={m.panelLabel} className="flex border-b border-border">
        {tabs.map(([value, label]) => (
          <Tabs.Trigger
            key={value}
            value={value}
            className={`flex-1 border-b-4 border-transparent py-2 text-sm font-semibold text-ink-muted data-[state=active]:border-primary data-[state=active]:text-ink-heading ${FOCUS}`}
          >
            {label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="chats" className={content}>
        <ChatList onOpen={onOpen} />
      </Tabs.Content>
      <Tabs.Content value="documents" className={content}>
        <DocumentList onOpen={onOpen} onNotice={onNotice} />
      </Tabs.Content>
      <Tabs.Content value="sources" className={content}>
        <Sources chat={chat} messageId={sourceId} />
      </Tabs.Content>
      <Tabs.Content value="agent" className={content}>
        <AgentSettings />
      </Tabs.Content>
    </Tabs.Root>
  );
}
