import { Minimize2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { UserAvatar } from "@/atlas/features/auth/UserAvatar";
import { AppBar } from "@/atlas/features/shell/AppBar";
import { messages } from "@/atlas/platform/messages";
import { useChatStore } from "@/atlas/state/chat-store";
import { Button } from "@/components/ui/button";

import { ChatPanel, type PanelTab } from "./ChatPanel";
import { ChatThread } from "./ChatThread";
import { FOCUS } from "./styles";
import { ROUTES } from "@/atlas/platform/routes";

const m = messages.chatPage;

// Full-screen chat: the conversation on the left, chats, documents, sources and agent on the right.
// Below 1024px one of the two shows at a time.
export function ChatScreen() {
  const chat = useChatStore((s) => s.chats.find((c) => c.id === s.activeId));
  const undo = useChatStore((s) => s.undo);
  const [tab, setTab] = useState<PanelTab>("chats");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [notice, setNotice] = useState("");
  if (!chat) return null;

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <AppBar withNav>
        <UserAvatar onDark />
      </AppBar>
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <h1 className="sr-only">{m.heading}</h1>
        <div className="flex justify-end gap-2 px-3 pt-2 lg:hidden">
          <Button type="button" variant="outline" size="sm" className={FOCUS} onClick={() => setPanelOpen(!panelOpen)}>
            {panelOpen ? m.showChat : m.showPanel}
          </Button>
        </div>
        <section className={`${panelOpen ? "hidden lg:flex" : "flex"} min-h-0 min-w-0 flex-1 flex-col bg-card`}>
          <div className="flex justify-end px-4 pt-2">
            <Button asChild variant="outline" size="sm" className={FOCUS}>
              <Link href={ROUTES.workspace}>
                <Minimize2 aria-hidden />
                {m.exitFullScreen}
              </Link>
            </Button>
          </div>
          <ChatThread
            chat={chat}
            onNotice={setNotice}
            onShowSources={(id) => {
              setSourceId(id);
              setTab("sources");
              setPanelOpen(true);
            }}
          />
        </section>
        <aside
          aria-label={m.panelLabel}
          className={`${panelOpen ? "flex" : "hidden lg:flex"} min-h-0 flex-1 flex-col border-s border-border lg:w-85 lg:flex-none`}
        >
          <ChatPanel
            chat={chat}
            tab={tab}
            sourceId={sourceId}
            onTab={setTab}
            onOpen={() => setPanelOpen(false)}
            onNotice={setNotice}
          />
          <div className="border-t border-border px-3 py-2 text-sm empty:hidden">
            <p role="status">{undo?.label ?? notice}</p>
            {undo || notice ? (
              <div className="flex gap-2">
                {undo ? (
                  <Button type="button" size="sm" className={FOCUS} onClick={useChatStore.getState().runUndo}>
                    {m.undo}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={FOCUS}
                  onClick={() => {
                    useChatStore.getState().dismissUndo();
                    setNotice("");
                  }}
                >
                  {m.dismiss}
                </Button>
              </div>
            ) : null}
          </div>
        </aside>
      </main>
    </div>
  );
}
