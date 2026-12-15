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
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";
import { useChatStore } from "@/atlas/state/chat-store";

import { ChatThread } from "./ChatThread";
import { FOCUS } from "./styles";

const m = messages.chat;
const untitled = messages.chatPage.untitled;

/** The report tools the sidebar opens, drawn by the editor (they need its actions). */
export interface SidebarTools {
  widgets: ReactNode;
  templates: ReactNode;
  layouts: ReactNode;
}

export type SidebarView = "menu" | "chat" | keyof SidebarTools;

/** The selection's properties, shown in the sidebar while something is selected. */
export interface SidebarContext {
  /** Changes with the selection, so a new one brings its Properties tab to the front. */
  key: string;
  /** The header: what is selected, for example the widget's title or "Page 2". */
  title: string;
  content: (openWidgets: () => void) => ReactNode;
  /** Back: clears the selection, and the sidebar returns to the view it showed before. */
  onClose: () => void;
}
type View = SidebarView;

const TOOL_ICONS: Record<keyof SidebarTools, LucideIcon> = {
  widgets: LayoutGrid,
  templates: LayoutTemplate,
  layouts: PanelsTopLeft,
};

// One sidebar surface, no lines inside it and none against the page: rows are told apart by space,
// and hover and the current row by a soft pill (owner request 2026-12-10, after a chat app's
// sidebar). Text weight marks the current row too, never the fill alone (R-20).
const ROW = cn(
  "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-[0.9375rem] text-ink hover:bg-black/[0.05]",
  FOCUS,
);
const ICON_BUTTON = cn(
  "inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-black/[0.05] hover:text-ink",
  FOCUS,
);

// The workspace's left sidebar (owner request 2026-12-10): a header with search and collapse; New
// chat; Guided report (the request, as questions); the report tools (Widgets, Templates, Layouts) and the chat page; then Recents, the chat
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
  context = null,
}: {
  collapsed: boolean;
  onToggle: () => void;
  tools: SidebarTools;
  /** Which view shows; the editor owns it, so a page's Add here can open Widgets. */
  view: SidebarView;
  onView: (view: SidebarView) => void;
  /** Opens the new report request, guided question by question (owner request 2026-12-10: the
   *  request no longer pops up when the workspace opens). */
  onGuided: () => void;
  /** What is selected on the canvas (a widget or a page): while set, the open sidebar shows its
   *  properties in place of the current view, and Back clears the selection (owner request
   *  2026-12-11: properties on the left, so the right side of the canvas stays free). */
  context?: SidebarContext | null;
}) {
  const router = useRouter();
  const chats = useChatStore((s) => s.chats);
  const activeId = useChatStore((s) => s.activeId);
  const { select, newChat } = useChatStore.getState();
  const chat = chats.find((c) => c.id === activeId);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  // While something is selected, its Properties tab shows first; picking another tab keeps the
  // selection and shows that tab. A new selection brings Properties back to the front.
  const [showContext, setShowContext] = useState(true);
  const [seenContextKey, setSeenContextKey] = useState<string | null>(null);
  const contextKey = context?.key ?? null;
  if (contextKey !== seenContextKey) {
    setSeenContextKey(contextKey);
    setShowContext(true);
  }
  // A view opened from elsewhere (a page's Add here opens Widgets) comes to the front too.
  const [seenView, setSeenView] = useState(view);
  if (view !== seenView) {
    setSeenView(view);
    setShowContext(false);
  }
  const showingContext = context !== null && showContext;
  const openChatPage = () => void router.push(ROUTES.chat);

  const needle = query.trim().toLowerCase();
  const threads = chats
    .filter((c) => !c.archived)
    .filter(
      (c) =>
        needle === "" || (c.title || untitled).toLowerCase().includes(needle),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);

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

  // The tab rail (owner request 2026-12-11): while something is selected, the sidebar keeps every
  // tool in reach as a column of tabs beside its panel, with Properties as a tab of its own. The
  // same rail is the collapsed sidebar. Each tab has its name under its icon; the current one is
  // marked with aria-current and a filled pill, not colour alone (R-20).
  const onTool = (next: View) => {
    setShowContext(false);
    setView(next);
    if (collapsed) onToggle();
  };
  const railItems: {
    id: string;
    icon: LucideIcon;
    label: string;
    current: boolean;
    onClick: () => void;
  }[] = [
    ...(context
      ? [
          {
            id: "properties",
            icon: SlidersHorizontal,
            label: m.properties,
            current: !collapsed && showContext,
            onClick: () => {
              setShowContext(true);
              if (collapsed) onToggle();
            },
          },
        ]
      : []),
    {
      id: "menu",
      icon: MessagesSquare,
      label: m.menuTab,
      current:
        !collapsed && !showingContext && (view === "menu" || view === "chat"),
      onClick: () => onTool("menu"),
    },
    ...toolItems.map((item) => ({
      id: item.id,
      icon: item.icon,
      label: item.label,
      current: !collapsed && !showingContext && view === item.id,
      onClick: () => onTool(item.id),
    })),
    {
      id: "guided",
      icon: Sparkles,
      label: m.guidedTab,
      current: false,
      onClick: onGuided,
    },
  ];
  const rail = (
    <nav
      aria-label={m.railLabel}
      className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 py-3"
    >
      {collapsed ? (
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
      ) : null}
      {railItems.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onClick}
          aria-current={item.current ? "page" : undefined}
          data-rail={item.id}
          className={cn(
            "flex w-16 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[0.6875rem] leading-tight text-ink-muted hover:bg-black/[0.05] hover:text-ink",
            item.current && "bg-tint font-bold text-ink-heading",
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
    back: { onClick: () => void; label: string; icon?: LucideIcon } = {
      onClick: () => setView("menu"),
      label: m.backLabel,
    },
  ) => {
    const BackIcon = back.icon ?? ArrowLeft;
    return (
      <>
        <div className="flex items-center gap-1 px-2 pt-3 pb-1">
          <button
            type="button"
            onClick={back.onClick}
            aria-label={back.label}
            title={back.label}
            className={ICON_BUTTON}
          >
            <BackIcon aria-hidden className="size-5 rtl:rotate-180" />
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
    showingContext && context ? (
      // The selection's properties. Done (the cross) deselects; the tabs stay beside it.
      subView(
        context.title,
        <div
          data-sidebar-context
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
        >
          {context.content(() => onTool("widgets"))}
        </div>,
        undefined,
        { onClick: context.onClose, label: m.closeProperties, icon: X },
      )
    ) : view === "menu" ? (
      <>
        <div className="flex items-center gap-1 px-4 pt-3 pb-2">
          <h2 className="me-auto text-lg font-extrabold tracking-[-0.02em] text-ink-heading">
            {context ? m.menuTab : m.sidebarTitle}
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
                  "h-10 w-full rounded-xl bg-black/[0.05] px-3 text-sm text-ink placeholder:text-ink-muted",
                  FOCUS,
                )}
              />
            </div>
          ) : null}

          <nav aria-label={m.sidebarLabel} className="flex flex-col gap-0.5">
            <button
              type="button"
              onClick={startChat}
              className={cn(ROW, "bg-black/[0.05] font-semibold")}
            >
              <SquarePen aria-hidden className="size-5 shrink-0" />
              {m.newChat}
            </button>
            {/* With the tab rail beside it (something is selected), the Chats tab is the chats
                only: the tools are the rail's own tabs (owner request 2026-12-11). */}
            {context ? null : (
              <>
                <button type="button" onClick={onGuided} className={ROW}>
                  <Sparkles aria-hidden className="size-5 shrink-0" />
                  {messages.pageTemplate.guided}
                </button>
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
              </>
            )}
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
              {threads.map((thread) => {
                const current = thread.id === activeId;
                return (
                  <li key={thread.id}>
                    <button
                      type="button"
                      aria-current={current ? "true" : undefined}
                      onClick={() => {
                        select(thread.id);
                        setView("chat");
                      }}
                      className={cn(
                        ROW,
                        "block truncate",
                        current &&
                          "bg-black/[0.05] font-semibold text-ink-heading",
                      )}
                    >
                      {thread.title || untitled}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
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
            {notice}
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
      className="z-20 flex shrink-0 border-e border-line bg-page"
    >
      {context ? <div className="border-e border-line">{rail}</div> : null}
      <div className="flex w-72 flex-col 2xl:w-80">{panel}</div>
    </aside>
  );
}
