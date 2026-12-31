import { useRouter } from "next/router";
import { useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Maximize2,
  PanelLeftClose,
  Search,
} from "lucide-react";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import { BookOpenTextIcon } from "@phosphor-icons/react/dist/csr/BookOpenText";
import { ChatsCircleIcon } from "@phosphor-icons/react/dist/csr/ChatsCircle";
import { LayoutIcon } from "@phosphor-icons/react/dist/csr/Layout";
import { NotePencilIcon } from "@phosphor-icons/react/dist/csr/NotePencil";
import { PuzzlePieceIcon } from "@phosphor-icons/react/dist/csr/PuzzlePiece";
import { ShapesIcon } from "@phosphor-icons/react/dist/csr/Shapes";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";

import { SidebarResizer, useSidebarWidth } from "./SidebarResizer";

import { Button } from "@/components/ui/button";

import { ChatRow } from "./ChatRow";
import { ChatThread } from "./ChatThread";
import { FOCUS, RAIL_BUTTON, RAIL_OPEN } from "./styles";

const m = messages.chat;
const untitled = messages.chatPage.untitled;

/** The report tools the sidebar opens, drawn by the editor (they need its actions). */
export interface SidebarTools {
  elements: ReactNode;
  widgets: ReactNode;
  templates: ReactNode;
  layouts: ReactNode;
}

/** A tool, the list of chats, or one conversation. The last two are both the Chats tab. */
export type SidebarView = "chats" | "chat" | keyof SidebarTools;

// Phosphor's, each with an outline of its own, so the tabs are told apart at a glance (owner request 2026-12-31).
// Imported one by one: the package's main file holds every icon.
const TOOL_ICONS: Record<keyof SidebarTools, PhosphorIcon> = {
  elements: ShapesIcon,
  widgets: PuzzlePieceIcon,
  templates: BookOpenTextIcon,
  layouts: LayoutIcon,
};
const TOOLS = Object.keys(TOOL_ICONS) as (keyof SidebarTools)[];

const ICON_BUTTON = cn(
  "inline-flex size-9 shrink-0 items-center justify-center rounded-button text-ink-muted hover:bg-ink/[0.06] hover:text-ink",
  FOCUS,
);
const PANEL_ID = "canvas-sidebar-panel";

// The canvas's left sidebar (owner request 2026-12-29), drawn like the chat page's: a rail of tabs, always there,
// and beside it the panel of the open one. The report tools come first (Elements, Widgets, Templates, Layouts);
// then, apart from them, Chats, with New chat, the search and Recents. A thread or New chat opens the conversation
// in the same tab, and Back returns to the list. The open tab, pressed again, closes the panel. The threads live in
// the chat store, so the chat page shows the same ones.
// PROPOSED (R-35): the rail 4.5rem, the panel 17rem (19rem from 1536px).
export function WorkspaceSidebar({
  collapsed,
  onToggle,
  tools,
  view,
  onView: setView,
  onGuided,
}: {
  /** The panel is closed: only the rail shows. */
  collapsed: boolean;
  onToggle: () => void;
  tools: SidebarTools;
  /** Which view shows; the editor owns it, so a page's Add here can open Elements. */
  view: SidebarView;
  onView: (view: SidebarView) => void;
  /** Opens the guided approach, offered in a chat with no messages yet. Left out once the report came from it
   *  (owner request 2026-12-11). */
  onGuided?: () => void;
}) {
  const router = useRouter();
  const chats = useChatStore((s) => s.chats);
  const activeId = useChatStore((s) => s.activeId);
  const undo = useChatStore((s) => s.undo);
  const liveNotice = useChatStore((s) => s.notice);
  const { newChat, runUndo, dismissUndo } = useChatStore.getState();
  const chat = chats.find((c) => c.id === activeId);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  // The Chats tab comes back to where it was left: the list, or the conversation.
  const [leftAt, setLeftAt] = useState<"chats" | "chat">("chats");
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useSidebarWidth("canvas");
  const openChatPage = () => void router.push(ROUTES.chat);

  const needle = query.trim().toLowerCase();
  const found = chats
    .filter(
      (c) =>
        needle === "" || (c.title || untitled).toLowerCase().includes(needle),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const threads = found.filter((c) => !c.archived);
  const archived = found.filter((c) => c.archived);

  const onChats = view === "chats" || view === "chat";
  const pick = (tab: "chats" | keyof SidebarTools) => {
    if (onChats) setLeftAt(view);
    const isOpen = tab === "chats" ? onChats : view === tab;
    if (!isOpen) setView(tab === "chats" ? leftAt : tab);
    if (isOpen || collapsed) onToggle();
  };
  const tab = (id: "chats" | keyof SidebarTools, Icon: PhosphorIcon, label: string) => {
    const open = !collapsed && (id === "chats" ? onChats : view === id);
    return (
      <button
        key={id}
        type="button"
        data-rail={id}
        aria-expanded={open}
        aria-controls={open ? PANEL_ID : undefined}
        onClick={() => pick(id)}
        className={cn(RAIL_BUTTON, open && RAIL_OPEN)}
      >
        <Icon aria-hidden weight={open ? "fill" : "duotone"} className="size-6" />
        <span className="w-full truncate text-center">{label}</span>
      </button>
    );
  };
  const rail = (
    <nav
      ref={railRef}
      aria-label={m.railLabel}
      className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 overflow-y-auto py-3"
    >
      {TOOLS.map((id) => tab(id, TOOL_ICONS[id], m[id]))}
      <span aria-hidden className="my-1 h-px w-10 shrink-0 bg-line" />
      {tab("chats", ChatsCircleIcon, m.chatsTab)}
    </nav>
  );

  if (collapsed) {
    return (
      <aside
        data-enter="left"
        aria-label={m.sidebarLabel}
        className="z-20 flex shrink-0 border-e border-line bg-page"
      >
        {rail}
      </aside>
    );
  }

  const title = view === "chat" ? chat?.title || untitled : view === "chats" ? m.chatsTab : m[view];
  const closeLabel = messages.chatPage.closePanel(onChats ? m.chatsTab : m[view]);
  // Closed, the panel hands the focus back to its tab in the rail (R-21).
  const close = () => {
    railRef.current?.querySelector<HTMLButtonElement>("[aria-expanded=true]")?.focus();
    onToggle();
  };

  const list = (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pb-4">
        <button
          type="button"
          onClick={() => {
            newChat(null);
            setView("chat");
          }}
          className={cn(
            "flex w-full shrink-0 items-center gap-3 rounded-button bg-ink/[0.06] px-3 py-2 text-start text-[0.9375rem] font-semibold text-ink",
            FOCUS,
          )}
        >
          <NotePencilIcon aria-hidden weight="duotone" className="size-6 shrink-0" />
          {m.newChat}
        </button>
        {searching ? (
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={m.searchChats}
            placeholder={m.searchPlaceholder}
            className={cn(
              "mt-2 h-10 w-full shrink-0 rounded-xl bg-ink/[0.06] px-3 text-sm text-ink placeholder:text-ink-muted",
              FOCUS,
            )}
          />
        ) : null}

        <h3 className="mt-4 mb-1 px-3 text-[0.9375rem] font-medium text-ink-muted">
          {m.recents}
        </h3>
        {threads.length === 0 ? (
          <p className="px-3 py-2 text-sm text-ink-muted">
            {needle ? m.noMatch : m.noThreads}
          </p>
        ) : (
          <ul aria-label={m.threadsLabel} className="flex flex-col gap-0.5">
            {threads.map((thread) => (
              <ChatRow key={thread.id} chat={thread} onOpen={() => setView("chat")} />
            ))}
          </ul>
        )}
        {archived.length > 0 ? (
          <>
            <h3 className="mt-5 mb-1 px-3 text-[0.9375rem] font-medium text-ink-muted">
              {messages.chatPage.archived}
            </h3>
            <ul aria-label={messages.chatPage.archived} className="flex flex-col gap-0.5">
              {archived.map((thread) => (
                <ChatRow key={thread.id} chat={thread} onOpen={() => setView("chat")} />
              ))}
            </ul>
          </>
        ) : null}
      </div>
      {/* A deleted or cleared chat can come back (R-10), as on the chat page. */}
      {undo ? (
        <div className="flex items-center gap-1 border-t border-line px-4 py-2 text-sm">
          <p role="status" className="min-w-0 flex-1">
            {undo.label}
          </p>
          <Button type="button" size="sm" className={FOCUS} onClick={runUndo}>
            {messages.chatPage.undo}
          </Button>
          <Button type="button" size="sm" variant="ghost" className={FOCUS} onClick={dismissUndo}>
            {messages.chatPage.dismiss}
          </Button>
        </div>
      ) : null}
    </>
  );

  const conversation = (
    <div className="flex min-h-0 flex-1 flex-col">
      {chat ? (
        <ChatThread
          chat={chat}
          compact
          onNotice={setNotice}
          onShowSources={openChatPage}
          onGuided={onGuided}
        />
      ) : null}
      <p
        role="status"
        className="px-3 pb-2 text-xs text-ink-muted empty:hidden"
      >
        {notice || liveNotice}
      </p>
    </div>
  );

  return (
    <aside
      data-enter="left"
      aria-label={m.sidebarLabel}
      className="relative z-20 flex shrink-0 border-e border-line bg-page"
    >
      {rail}
      {/* The conversation gets a wider panel than the list and the tools (reviewer feedback
          2026-12-12), within what a small window leaves. */}
      <div
        ref={panelRef}
        id={PANEL_ID}
        style={width === null ? undefined : { width }}
        className={cn(
          "flex max-w-[calc(100vw-4.5rem)] flex-col border-s border-line",
          width !== null ? null : view === "chat" ? "w-[25rem]" : "w-[17rem] 2xl:w-[19rem]",
        )}
      >
        <div className={cn("flex items-center gap-1 pe-2 pt-2.5 pb-1", view === "chat" ? "ps-2" : "ps-4")}>
          {view === "chat" ? (
            <button
              type="button"
              onClick={() => setView("chats")}
              aria-label={m.backLabel}
              title={m.backLabel}
              className={ICON_BUTTON}
            >
              <ArrowLeft aria-hidden className="size-5 rtl:rotate-180" />
            </button>
          ) : null}
          <h2 className="me-auto min-w-0 truncate text-[0.9375rem] font-bold text-ink-heading">
            {title}
          </h2>
          {view === "chats" ? (
            <button
              type="button"
              onClick={() => {
                setSearching((on) => !on);
                setQuery("");
                requestAnimationFrame(() => searchRef.current?.focus());
              }}
              aria-label={m.searchChats}
              aria-expanded={searching}
              title={m.searchChats}
              className={ICON_BUTTON}
            >
              <Search aria-hidden className="size-4.5" />
            </button>
          ) : null}
          {onChats ? (
            <button
              type="button"
              onClick={openChatPage}
              aria-label={m.expandLabel}
              title={m.expandLabel}
              className={ICON_BUTTON}
            >
              <Maximize2 aria-hidden className="size-4.5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={close}
            aria-label={closeLabel}
            title={closeLabel}
            className={ICON_BUTTON}
          >
            <PanelLeftClose aria-hidden className="size-4.5" />
          </button>
        </div>
        {view === "chats" ? (
          list
        ) : view === "chat" ? (
          conversation
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
            {tools[view]}
          </div>
        )}
      </div>
      {/* Its right edge can be dragged to any width the user prefers (owner request 2026-12-17). */}
      <SidebarResizer target={panelRef} width={width} onWidth={setWidth} />
    </aside>
  );
}
