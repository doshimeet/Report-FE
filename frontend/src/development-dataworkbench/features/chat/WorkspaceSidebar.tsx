import { useRouter } from "next/router";
import { useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  LayoutGrid,
  LayoutTemplate,
  Maximize2,
  MessagesSquare,
  PanelLeft,
  PanelsTopLeft,
  Search,
  Shapes,
  Sparkles,
  SquarePen,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";

import { SidebarResizer, useSidebarWidth } from "./SidebarResizer";

import { Button } from "@/components/ui/button";

import { ChatRow } from "./ChatRow";
import { ChatThread } from "./ChatThread";
import { FOCUS } from "./styles";

const m = messages.chat;
const untitled = messages.chatPage.untitled;

/** The report tools the sidebar opens, drawn by the editor (they need its actions). */
export interface SidebarTools {
  elements: ReactNode;
  widgets: ReactNode;
  templates: ReactNode;
  layouts: ReactNode;
}

export type SidebarView = "menu" | "chat" | keyof SidebarTools;

type View = SidebarView;

const TOOL_ICONS: Record<keyof SidebarTools, LucideIcon> = {
  elements: Shapes,
  widgets: LayoutGrid,
  templates: LayoutTemplate,
  layouts: PanelsTopLeft,
};

// One sidebar surface, no lines inside it and none against the page: rows are told apart by space,
// and hover and the current row by a soft pill (owner request 2026-12-10, after a chat app's
// sidebar). Text weight marks the current row too, never the fill alone (R-20).
const ROW = cn(
  "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-[0.9375rem] text-ink hover:bg-ink/[0.06]",
  FOCUS,
);
const ICON_BUTTON = cn(
  "inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-ink/[0.06] hover:text-ink",
  FOCUS,
);

// The workspace's left sidebar (owner request 2026-12-10): a header with search and collapse; New
// chat; Guided report (the request, as questions); the report tools (Elements, Widgets, Templates, Layouts) and the chat page; then Recents, the chat
// threads. A thread or New chat opens the conversation in the sidebar; a tool opens its panel there;
// Back returns to the menu. Collapsed, it is a rail of the same items as icons. The threads live in
// the chat store, so the chat page (Expand) shows the same ones.
// PROPOSED (R-35): 18rem open (20rem from 1536px), 3.75rem collapsed; rows 40px.
export function WorkspaceSidebar({
  collapsed,
  onToggle,
  tools,
  view,
  onView: setView,
  onGuided,
}: {
  collapsed: boolean;
  onToggle: () => void;
  tools: SidebarTools;
  /** Which view shows; the editor owns it, so a page's Add here can open Widgets. */
  view: SidebarView;
  onView: (view: SidebarView) => void;
  /** Opens the new report request, guided question by question (owner request 2026-12-10: the
   *  request no longer pops up when the workspace opens). Left out once the report came from the
   *  guided flow: Guided report then shows neither in the rail nor in the menu (owner request
   *  2026-12-11). */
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
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useSidebarWidth();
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

  const startChat = () => {
    newChat(null);
    setView("chat");
  };
  const toolItems = (Object.keys(TOOL_ICONS) as (keyof SidebarTools)[]).map(
    (id) => ({
      id,
      icon: TOOL_ICONS[id],
      label: m[id],
    }),
  );

  // The collapsed sidebar: every tool as a tab with its name under its icon; a press opens the
  // sidebar at that view. A selection's properties are on the right of the canvas
  // (PropertiesSidebar, reviewer feedback 2026-12-12), so this side never changes with it.
  const onTool = (next: View) => {
    setView(next);
    onToggle();
  };
  const railItems: {
    id: string;
    icon: LucideIcon;
    label: string;
    onClick: () => void;
  }[] = [
    {
      id: "menu",
      icon: MessagesSquare,
      label: m.menuTab,
      onClick: () => onTool("menu"),
    },
    ...toolItems.map((item) => ({
      id: item.id,
      icon: item.icon,
      label: item.label,
      onClick: () => onTool(item.id),
    })),
    ...(onGuided
      ? [
          {
            id: "guided",
            icon: Sparkles,
            label: m.guidedTab,
            onClick: onGuided,
          },
        ]
      : []),
  ];
  const rail = (
    <nav
      aria-label={m.railLabel}
      className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 py-3"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={m.open2}
        title={m.open2}
        aria-expanded={false}
        className={cn(ICON_BUTTON, "mb-1")}
      >
        <PanelLeft aria-hidden className="size-5" />
      </button>
      {railItems.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onClick}
          data-rail={item.id}
          className={cn(
            "flex w-16 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[0.6875rem] leading-tight text-ink-muted hover:bg-ink/[0.06] hover:text-ink",
            FOCUS,
          )}
        >
          <item.icon aria-hidden className="size-5" />
          <span className="w-full truncate text-center">{item.label}</span>
        </button>
      ))}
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

  // A view other than the menu: Back, its name, and its content filling the sidebar.
  const subView = (
    title: string,
    content: ReactNode,
    action?: ReactNode,
  ) => {
    return (
      <>
        <div className="flex items-center gap-1 px-2 pt-3 pb-1">
          <button
            type="button"
            onClick={() => setView("menu")}
            aria-label={m.backLabel}
            title={m.backLabel}
            className={ICON_BUTTON}
          >
            <ArrowLeft aria-hidden className="size-5 rtl:rotate-180" />
          </button>
          <h2 className="me-auto min-w-0 truncate text-[0.9375rem] font-bold text-ink-heading">
            {title}
          </h2>
          {action}
        </div>
        {content}
      </>
    );
  };

  const panel =
    view === "menu" ? (
      <>
        <div className="flex items-center gap-1 px-4 pt-3 pb-2">
          <h2 className="me-auto text-lg font-extrabold tracking-[-0.02em] text-ink-heading">
            {m.sidebarTitle}
          </h2>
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
            <Search aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            aria-label={m.collapse}
            title={m.collapse}
            aria-expanded
            className={ICON_BUTTON}
          >
            <PanelLeft aria-hidden className="size-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pb-4">
          {searching ? (
            <div className="px-1 pb-2">
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={m.searchChats}
                placeholder={m.searchPlaceholder}
                className={cn(
                  "h-10 w-full rounded-xl bg-ink/[0.06] px-3 text-sm text-ink placeholder:text-ink-muted",
                  FOCUS,
                )}
              />
            </div>
          ) : null}

          <nav aria-label={m.sidebarLabel} className="flex flex-col gap-0.5">
            <button
              type="button"
              onClick={startChat}
              className={cn(ROW, "bg-ink/[0.06] font-semibold")}
            >
              <SquarePen aria-hidden className="size-5 shrink-0" />
              {m.newChat}
            </button>
                {onGuided ? (
                  <button type="button" onClick={onGuided} className={ROW}>
                    <Sparkles aria-hidden className="size-5 shrink-0" />
                    {messages.pageTemplate.guided}
                  </button>
                ) : null}
                {toolItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={ROW}
                  >
                    <item.icon aria-hidden className="size-5 shrink-0" />
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={openChatPage}
                  aria-label={m.expandLabel}
                  className={ROW}
                >
                  <Maximize2 aria-hidden className="size-5 shrink-0" />
                  {m.chatPage}
                </button>
          </nav>

          <h3 className="mt-6 mb-1 px-3 text-[0.9375rem] font-medium text-ink-muted">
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
    ) : view === "chat" ? (
      subView(
        chat?.title || untitled,
        <div className="flex min-h-0 flex-1 flex-col">
          {chat ? (
            <ChatThread
              chat={chat}
              compact
              onNotice={setNotice}
              onShowSources={openChatPage}
            />
          ) : null}
          <p
            role="status"
            className="px-3 pb-2 text-xs text-ink-muted empty:hidden"
          >
            {notice || liveNotice}
          </p>
        </div>,
        <button
          type="button"
          onClick={openChatPage}
          aria-label={m.expandLabel}
          title={m.expandLabel}
          className={ICON_BUTTON}
        >
          <Maximize2 aria-hidden className="size-4.5" />
        </button>,
      )
    ) : (
      subView(
        m[view],
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
          {tools[view]}
        </div>,
      )
    );

  return (
    <aside
      data-enter="left"
      aria-label={m.sidebarLabel}
      className="relative z-20 flex shrink-0 border-e border-line bg-page"
    >
      {/* The conversation gets a wider sidebar than the menu and the tools (reviewer feedback
          2026-12-12), within what a small window leaves. */}
      <div
        ref={panelRef}
        style={width === null ? undefined : { width }}
        className={cn(
          "flex flex-col",
          width !== null ? "max-w-[calc(100vw-4.5rem)]" : view === "chat" ? "w-[min(26rem,calc(100vw-4.5rem))]" : "w-72 2xl:w-80",
        )}
      >
        {panel}
      </div>
      {/* Its right edge can be dragged to any width the user prefers (owner request 2026-12-17). */}
      <SidebarResizer target={panelRef} width={width} onWidth={setWidth} />
    </aside>
  );
}
