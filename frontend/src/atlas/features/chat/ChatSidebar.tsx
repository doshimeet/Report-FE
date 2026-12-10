import { useState } from "react";

import { messages } from "@/atlas/platform/messages";
import { useChatStore } from "@/atlas/state/chat-store";

import { ChatPanel, type PanelTab } from "./ChatPanel";
import { ChatThread } from "./ChatThread";

const m = messages.chat;

// The editor's chat, docked on the left. Three states, driven by the caller:
// - open: 20% of the window (at least 17rem), the conversation only;
// - full view: the whole workspace, like a chat app: the chats, documents and sources on the left
//   and the conversation in a centred column;
// - closed: slid off to the left (width 0, `inert`), reopened from the Chat toggle in the sub-bar.
// The width change is a transition only under `motion-safe`. PROPOSED sizes (R-35).
// No header of its own (owner request 2026-12-09): the editor's icon rail (EditorRail) names it and
// holds Chat (show or hide) and Full view. New chat, download and clear live in the full view, which
// has the chat list.
export function ChatSidebar({
  id,
  open,
  full,
  onToggleFull,
}: {
  id: string;
  open: boolean;
  full: boolean;
  /** Opens the full view (used by "Show sources"); the rail's Full view item does the same. */
  onToggleFull: () => void;
}) {
  const chat = useChatStore((s) => s.chats.find((c) => c.id === s.activeId));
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
      className="z-20 flex shrink-0 overflow-hidden border-border panel-sky motion-safe:transition-[width] motion-safe:duration-300 data-[open=true]:border-e"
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
