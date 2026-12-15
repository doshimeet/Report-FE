import { Minimize2, PanelRight } from "lucide-react";
import { useState } from "react";

import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { AppShell } from "@/development-dataworkbench/features/shell/AppShell";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import { useReportList } from "@/development-dataworkbench/state/reports-store";
import { Button } from "@/components/ui/button";

import { ChatPanel, type PanelTab } from "./ChatPanel";
import { ChatThread } from "./ChatThread";
import { ReportPane } from "./ReportPane";
import { useOpenWorkspace } from "./AnswerWidgets";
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
  // The sidebar's panel beside its rail: closed until a tab opens it.
  const [shown, setShown] = useState(false);
  const [notice, setNotice] = useState("");
  const reportOpen = useChatStore((s) => s.reportOpen);
  const { setReportOpen } = useChatStore.getState();
  const openWorkspace = useOpenWorkspace();
  const hasReport = useReportList().length > 0;
  const showReport = reportOpen && hasReport;
  if (!chat) return null;

  return (
    // No app sidebar in the chat (owner request 2026-12-14): the chat keeps its own rail.
    <AppShell bar={<UserAvatar />} sidebar={false}>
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
          className={`${panelOpen && !showReport ? "flex" : "hidden lg:flex"} min-h-0 flex-1 flex-col border-e border-line bg-page lg:flex-none`}
        >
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
        </aside>
        <section
          // The conversation in the workspace's frame on the landing sky with the canvas dots (owner
          // request 2026-12-11).
          className={`${panelOpen || showReport ? "hidden lg:flex" : "flex"} workspace-frame chat-stage relative m-2 min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-none border border-line-strong/40`}
        >
          {/* No bar above the conversation (owner request 2026-12-11): the buttons sit in the corner with no
              background or border. They take their own row, so the conversation never scrolls under them. */}
          <div className={`flex shrink-0 flex-wrap justify-end gap-2 px-4 pt-3 ${showReport ? "hidden" : ""}`}>
            {hasReport && !showReport ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={`rounded-full bg-card/90 shadow-sm ${FOCUS}`}
                onClick={() => setReportOpen(true)}
              >
                <PanelRight aria-hidden />
                {m.report.open}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={`rounded-full bg-card/90 shadow-sm ${FOCUS}`}
              onClick={openWorkspace}
            >
              <Minimize2 aria-hidden />
              {m.exitFullScreen}
            </Button>
          </div>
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
          <div className="border-t border-border px-3 py-2 text-sm empty:hidden">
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
        {showReport ? <ReportPane onClose={() => setReportOpen(false)} /> : null}
      </main>
    </AppShell>
  );
}
