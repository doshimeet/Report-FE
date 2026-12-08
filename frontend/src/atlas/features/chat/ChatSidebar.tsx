import { Maximize2, Minimize2, PanelLeftClose, SquarePen } from "lucide-react";
import { useState } from "react";

import { messages } from "@/atlas/platform/messages";
import { useChatStore } from "@/atlas/state/chat-store";
import { Button } from "@/components/ui/button";

import { ChatPanel, type PanelTab } from "./ChatPanel";
import { ChatThread } from "./ChatThread";
import { FOCUS } from "./styles";

const m = messages.chat;

// The editor's chat, docked on the left. Three states, driven by the caller:
// - open: 20% of the window (at least 17rem), the conversation only;
// - full view: the whole workspace, like a chat app: the chats, documents and sources on the left
//   and the conversation in a centred column;
// - closed: slid off to the left (width 0, `inert`), reopened from the Chat toggle in the sub-bar.
// The width change is a transition only under `motion-safe`. PROPOSED sizes (R-35).
export function ChatSidebar({
  id,
  open,
  full,
  onMinimize,
  onToggleFull,
}: {
  id: string;
  open: boolean;
  full: boolean;
  onMinimize: () => void;
  onToggleFull: () => void;
}) {
  const chat = useChatStore((s) => s.chats.find((c) => c.id === s.activeId));
  const documentId = chat?.documentId ?? null;
  const [tab, setTab] = useState<PanelTab>("chats");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const shown = open || full;

  return (
    <aside
      id={id}
      aria-label={m.title}
      inert={!shown}
      data-open={shown}
      style={{ width: full ? "100%" : open ? "max(20%, 17rem)" : 0 }}
      className="z-20 flex shrink-0 overflow-hidden border-border bg-card motion-safe:transition-[width] motion-safe:duration-300 data-[open=true]:border-e"
    >
      {full ? (
        <div className="flex w-72 shrink-0 flex-col border-e border-border bg-page">
          {chat ? (
            <ChatPanel
              chat={chat}
              tab={tab}
              sourceId={sourceId}
              onTab={setTab}
              onOpen={() => undefined}
              onNotice={setNotice}
            />
          ) : null}
        </div>
      ) : null}

      <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${full ? "" : "w-[max(20vw,17rem)]"}`}>
        <div className="flex h-11 shrink-0 items-center gap-1 border-b border-border px-2">
          <p className="flex-1 px-1 text-sm font-extrabold tracking-[-0.01em] text-ink-heading">{m.title}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={m.newChat}
            title={m.newChat}
            className={FOCUS}
            onClick={() => useChatStore.getState().newChat(documentId)}
          >
            <SquarePen aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={full}
            className={FOCUS}
            onClick={onToggleFull}
          >
            {full ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
            {full ? m.exitFullView : m.fullView}
          </Button>
          {full ? null : (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={m.minimize}
              title={m.minimize}
              aria-controls={id}
              aria-expanded={open}
              className={FOCUS}
              onClick={onMinimize}
            >
              <PanelLeftClose aria-hidden />
            </Button>
          )}
        </div>
        {chat ? (
          <ChatThread
            chat={chat}
            compact={!full}
            onNotice={setNotice}
            onShowSources={(messageId) => {
              setSourceId(messageId);
              setTab("sources");
              if (!full) onToggleFull();
            }}
          />
        ) : null}
        <p role="status" className="px-3 pb-2 text-xs text-ink-muted empty:hidden">
          {notice}
        </p>
      </div>
    </aside>
  );
}
