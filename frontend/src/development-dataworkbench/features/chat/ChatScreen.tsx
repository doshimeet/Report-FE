import { PanelRight } from "lucide-react";
import { useState } from "react";

import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { AppShell } from "@/development-dataworkbench/features/shell/AppShell";
import { CrashGuard } from "@/development-dataworkbench/features/shell/CrashGuard";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import { useSearchStore } from "@/development-dataworkbench/state/search-store";
import { useReportList } from "@/development-dataworkbench/state/reports-store";
import { Button } from "@/components/ui/button";

import { ChatGraphs } from "./ChatGraphs";
import { ChatPanel, type PanelTab } from "./ChatPanel";
import { ChatThread } from "./ChatThread";
import { ReportPane } from "./ReportPane";
import { FOCUS } from "./styles";

const m = messages.chatPage;

// Full-screen chat: chats, documents, sources and agent in a left sidebar, as in the workspace
// (owner request 2026-12-11), and the conversation beside it. Below 1024px one of the two shows at a
// time. The report opens on the right (owner request 2026-12-12): the chat list, the conversation and
// the report side by side, so the person sees the report grow while they keep chatting.
export function ChatScreen() {
  const chat = useChatStore((s) => s.chats.find((c) => c.id === s.activeId));
  const undo = useChatStore((s) => s.undo);
  const liveNotice = useChatStore((s) => s.notice);
  const [tab, setTab] = useState<PanelTab>("chats");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  // A chat the search opened comes into view, also where the list covers the conversation.
  const chatsShown = useSearchStore((s) => s.chatsShown);
  const [seen, setSeen] = useState(chatsShown);
  if (seen !== chatsShown) {
    setSeen(chatsShown);
    setPanelOpen(false);
  }
  // The sidebar's panel beside its rail: closed until a tab opens it.
  const [shown, setShown] = useState(false);
  const [notice, setNotice] = useState("");
  const busy = useChatStore((s) => s.busyChatId !== null && s.busyChatId === s.activeId);
  const reportOpen = useChatStore((s) => s.reportOpen);
  const { setReportOpen } = useChatStore.getState();
  const hasReport = useReportList().length > 0;
  const showReport = reportOpen && hasReport;
  if (!chat) return null;

  return (
    // The way to the canvas is Canvas in the top bar (owner request 2026-12-29).
    <AppShell bar={<UserAvatar />}>
      <main id="main" className="flex min-h-0 flex-1 flex-col bg-page lg:flex-row">
        <h1 className="sr-only">{m.heading}</h1>
        <div className={`flex justify-end gap-2 px-3 pt-2 lg:hidden ${showReport ? "hidden" : ""}`}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={FOCUS}
            onClick={() => setPanelOpen(!panelOpen)}
          >
            {panelOpen ? m.showChat : m.showPanel}
          </Button>
        </div>
        <aside
          aria-label={m.panelLabel}
          className={`${panelOpen && !showReport ? "flex" : "hidden lg:flex"} relative min-h-0 flex-1 flex-col border-e border-line bg-card lg:flex-none`}
        >
          <CrashGuard>
            <ChatPanel
              chat={chat}
              tab={tab}
              shown={shown}
              onShown={setShown}
              sourceId={sourceId}
              onTab={setTab}
              onOpen={() => setPanelOpen(false)}
              onNotice={setNotice}
            />
          </CrashGuard>
        </aside>
        <section
          className={`${panelOpen || showReport ? "hidden lg:flex" : "flex"} relative isolate min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}
        >
          <ChatGraphs busy={busy} talking={chat.messages.length > 0} />
          {/* No bar above the conversation (owner request 2026-12-11): the button sits in the corner with no
              background or border. It takes its own row, so the conversation never scrolls under it. The row is
              always as high as the button, so nothing moves as it comes and goes (owner request 2026-12-28). */}
          <div className="flex min-h-11 shrink-0 flex-wrap justify-end gap-2 px-4 pt-3">
            {hasReport && !showReport ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={`rounded-button bg-card/90 shadow-sm ${FOCUS}`}
                onClick={() => setReportOpen(true)}
              >
                <PanelRight aria-hidden />
                {m.report.open}
              </Button>
            ) : null}
          </div>
          <CrashGuard resetKey={chat.id}>
            <ChatThread
              chat={chat}
              onNotice={setNotice}
              onShowSources={(id) => {
                setSourceId(id);
                setTab("sources");
                setShown(true);
                setPanelOpen(true);
              }}
            />
          </CrashGuard>
          <div className={undo || notice || liveNotice ? "border-t border-border px-3 py-2 text-sm" : undefined}>
            <p role="status">{undo?.label ?? (notice || liveNotice)}</p>
            {undo || notice || liveNotice ? (
              <div className="flex gap-2">
                {undo ? (
                  <Button
                    type="button"
                    size="sm"
                    className={FOCUS}
                    onClick={useChatStore.getState().runUndo}
                  >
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
                    useChatStore.getState().dismissNotice();
                    setNotice("");
                  }}
                >
                  {m.dismiss}
                </Button>
              </div>
            ) : null}
          </div>
        </section>
        {showReport ? (
          <CrashGuard>
            <ReportPane onClose={() => setReportOpen(false)} />
          </CrashGuard>
        ) : null}
      </main>
    </AppShell>
  );
}
