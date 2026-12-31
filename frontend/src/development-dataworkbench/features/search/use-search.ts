import { useRouter } from "next/router";
import {
  ChartLine, Download, Eye, FilePlus2, FileText, Files, Globe, LayoutDashboard, MessageSquare, MessageSquarePlus, Moon, Paperclip,
  Settings2, Sparkles, StickyNote, Sun, type LucideIcon,
} from "lucide-react";

import { matchOf, searchWords, type Match } from "@/development-dataworkbench/domain/search";
import { EXPORT_FORMATS } from "@/development-dataworkbench/domain/report-export";
import { cancelSwitch, openListed } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import { useSearchStore, type CanvasSearch } from "@/development-dataworkbench/state/search-store";
import { useThemeStore } from "@/development-dataworkbench/state/theme-store";

import { DATA_LIVE, useDataMatches, useReports } from "./search-data";

const m = messages.search;

export type SearchTab = keyof typeof m.tabs;

export interface SearchRow {
  id: string;
  title: string;
  Icon: LucideIcon;
  meta?: string;
  line?: string;
  /** Why it cannot be chosen now. */
  locked?: string;
  /** Said while it is on its way. */
  working?: string;
  /** Said when it did not work. */
  failed?: string;
  /** False: it did not work, and the window stays open. */
  run: () => void | Promise<boolean | void>;
}

export interface SearchGroup {
  id: string;
  title: string;
  rows: SearchRow[];
}

// PROPOSED (R-35): how many of each kind All shows. The tab of the kind shows them all.
const IN_ALL = 4;
const RECENT = 5;

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const DAY_AND_YEAR = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function dayOf(at: number): string {
  const date = new Date(at);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return m.today;
  if (date.toDateString() === yesterday.toDateString()) return m.yesterday;
  return (date.getFullYear() === today.getFullYear() ? DAY : DAY_AND_YEAR).format(date);
}

type Found = SearchRow & { at: number; rank: Match["rank"] };
const byMatch = (a: Found, b: Found) => b.rank - a.rank || b.at - a.at;

/** What the window lists for these words, by group, and how to go to each of them. */
export function useSearch(query: string, tab: SearchTab, canvas: CanvasSearch | null) {
  const router = useRouter();
  const reports = useReports();
  const chats = useChatStore((state) => state.chats);
  const documents = useChatStore((state) => state.documents);
  const mode = useThemeStore((state) => state.mode);
  const data = useDataMatches(tab === "all" || tab === "data" ? query : "");
  const words = searchWords(query);
  const typing = words.length > 0;

  const go = async (path: string) => {
    if (router.pathname !== path) await router.push(path);
  };
  const openChat = (documentId: string | null, words?: string) => {
    const store = useChatStore.getState();
    store.newChat(documentId);
    if (words) {
      // An empty chat is used again. What was typed in it stays.
      const { chats, activeId } = useChatStore.getState();
      const typed = chats.find((chat) => chat.id === activeId)?.draft.trim();
      store.setDraft(typed ? `${typed}\n${words}` : words);
    }
    useSearchStore.getState().chatShown();
    return go(ROUTES.chat);
  };

  const listed = <T,>(items: T[], read: (item: T) => { title: string; text?: string; at: number; row: Omit<SearchRow, "title" | "line"> }): Found[] =>
    items
      .flatMap((item) => {
        const { title, text, at, row } = read(item);
        const match = matchOf({ title, text }, words);
        return match ? [{ ...row, title, line: match.line, rank: match.rank, at }] : [];
      })
      .toSorted(byMatch);

  const reportRows = listed(reports.items, (report) => ({
    title: report.title,
    at: report.updatedAt ?? Number.MAX_SAFE_INTEGER,
    row: {
      id: `report-${report.id}`,
      Icon: FileText,
      meta: report.updatedAt === null ? m.kinds.report : `${m.kinds.report} · ${dayOf(report.updatedAt)}`,
      working: m.working.open,
      failed: m.openFailed,
      run: async () => {
        if (!(await openListed(report.id))) return false;
        await go(ROUTES.workspace);
      },
    },
  }));
  // A chat nobody wrote in is not one to find. The words of a chat are searched once it was read.
  const chatRows = listed(
    chats.filter((chat) => chat.title || chat.messages.length > 0),
    (chat) => ({
      title: chat.title || messages.chatPage.untitled,
      text: chat.messages.map((message) => message.text).join(" "),
      at: chat.updatedAt,
      row: {
        id: `chat-${chat.id}`,
        Icon: MessageSquare,
        meta: `${chat.archived ? m.archived : m.kinds.chat} · ${dayOf(chat.updatedAt)}`,
        run: () => {
          useChatStore.getState().select(chat.id);
          useSearchStore.getState().chatShown();
    return go(ROUTES.chat);
        },
      },
    }),
  );
  const fileRows = listed(documents, (file) => ({
    title: file.name,
    at: 0,
    row: { id: `file-${file.id}`, Icon: Paperclip, meta: m.kinds.file, run: () => openChat(file.id) },
  }));
  const canvasRows = canvas
    ? [
        ...listed(canvas.widgets, (widget) => ({
          title: widget.title,
          text: widget.text,
          at: 0,
          row: {
            id: `widget-${widget.id}`,
            Icon: widget.Icon,
            meta: [widget.hidden ? m.hidden : null, widget.kind, widget.page === null ? null : m.page(widget.page)].filter(Boolean).join(" · "),
            run: () => canvas.showWidget(widget.id),
          },
        })),
        ...listed(canvas.pages, (page) => ({
          title: m.page(page.number),
          at: 0,
          row: { id: `page-${page.number}`, Icon: StickyNote, meta: m.pageMeta, run: () => canvas.showPage(page.number - 1) },
        })),
      ].toSorted(byMatch)
    : [];
  const dataRows: SearchRow[] = [
    ...data.indicators.map((one): SearchRow => ({
      id: `indicator-${one.database.id}-${one.id}`,
      title: one.name,
      Icon: ChartLine,
      line: [one.database.name, one.years?.replace(/^(\d{4}(?:-\d{2})?)-(\d{4}(?:-\d{2})?)$/, "$1 to $2")].filter(Boolean).join(" · "),
      meta: canvas?.addIndicator ? m.addWidget : m.askInChat,
      working: canvas?.addIndicator ? m.working.add : undefined,
      failed: m.addFailed,
      run: () => (canvas?.addIndicator ? canvas.addIndicator({ database: one.database.id, id: one.id }) : openChat(null, m.chatDraft(one.name))),
    })),
    ...data.economies.map((one): SearchRow => ({
      id: `economy-${one.code}`,
      title: one.name,
      Icon: Globe,
      meta: m.askInChat,
      run: () => openChat(null, m.economyDraft(one.name)),
    })),
  ];

  const { setMode } = useThemeStore.getState();
  const actions: SearchRow[] = [
    { id: "new-report", title: m.newReport, Icon: FilePlus2, run: () => go(ROUTES.guided) },
    { id: "new-chat", title: m.newChat, Icon: MessageSquarePlus, run: () => openChat(null) },
    ...(canvas?.preview ? [{ id: "preview", title: m.preview, Icon: Eye, run: canvas.preview }] : []),
    ...(canvas?.preview
      ? EXPORT_FORMATS.map((format) => ({
          id: `download-${format}`,
          title: m.download[format],
          Icon: Download,
          locked: canvas.downloadLocked ?? undefined,
          run: () => canvas.download(format),
        }))
      : []),
    ...(canvas?.settings ? [{ id: "settings", title: m.settings, Icon: Settings2, run: canvas.settings }] : []),
    ...(router.pathname === ROUTES.reports ? [] : [{ id: "all-reports", title: m.allReports, Icon: Files, run: () => go(ROUTES.reports) }]),
    ...(router.pathname === ROUTES.workspace ? [] : [{ id: "canvas", title: m.canvas, Icon: LayoutDashboard, run: () => go(ROUTES.workspace) }]),
    mode === "dark"
      ? { id: "mode", title: m.light, Icon: Sun, run: () => setMode("light") }
      : { id: "mode", title: m.dark, Icon: Moon, run: () => setMode("dark") },
  ];
  const actionRows = typing ? actions.filter(({ title }) => matchOf({ title }, words)) : actions.filter(({ id }) => ["new-report", "new-chat", "preview", "download-pdf"].includes(id));

  // An action named by its first words comes first, so Enter does it. Data is last: it arrives after the rest, and must
  // not take the place of a row the person is about to choose.
  const startsWithWords = ({ title }: SearchRow) => matchOf({ title }, words)?.rank === 3;
  const namedActions = typing ? actionRows.filter(startsWithWords) : [];
  const otherActions = actionRows.filter((row) => !namedActions.includes(row));
  // The source also answers with names far from the words. All leaves them out; the Data tab has every one.
  const isNear = ({ title, line }: SearchRow) => words.some((word) => matchOf({ title, text: line }, [word]) !== null);
  const nearIndicators = dataRows.slice(0, data.indicators.length).filter(isNear);
  const nearEconomies = dataRows.slice(data.indicators.length).filter(isNear);

  const ask: SearchRow = {
    id: "ask",
    title: m.ask(query.trim()),
    Icon: Sparkles,
    meta: m.askMeta,
    run: () => openChat(null, query.trim()),
  };

  const byTab: Record<Exclude<SearchTab, "all">, SearchRow[]> = { reports: reportRows, chats: chatRows, canvas: canvasRows, files: fileRows, data: dataRows };
  const tabs = (Object.keys(m.tabs) as SearchTab[]).filter((id) => (id !== "canvas" || canvas !== null) && (id !== "data" || DATA_LIVE));
  const group = (id: string, title: string, rows: SearchRow[]): SearchGroup[] => (rows.length > 0 ? [{ id, title, rows }] : []);

  const groups =
    tab !== "all"
      ? group(tab, tab === "canvas" ? m.inReport : m.tabs[tab], byTab[tab])
      : typing
        ? [
            ...group("named-actions", m.actions, namedActions),
            ...group("canvas", m.inReport, canvasRows.slice(0, IN_ALL)),
            ...group("reports", m.tabs.reports, reportRows.slice(0, IN_ALL)),
            ...group("chats", m.tabs.chats, chatRows.slice(0, IN_ALL)),
            ...group("files", m.tabs.files, fileRows.slice(0, IN_ALL)),
            ...group("actions", m.actions, otherActions),
            // The names of indicators come first; an economy keeps a place.
            ...group("data", m.tabs.data, [...nearIndicators.slice(0, IN_ALL - Math.min(1, nearEconomies.length)), ...nearEconomies.slice(0, 1)]),
          ]
        : [
            ...group("recent", m.recent, [...reportRows, ...chatRows].toSorted((a, b) => b.at - a.at).slice(0, RECENT)),
            ...group("actions", m.actions, actionRows),
          ];
  const found = groups.reduce((sum, { rows }) => sum + rows.length, 0);

  return {
    groups: typing ? [...groups, ...group("ask", m.more, [ask])] : groups,
    found,
    typing,
    words,
    tabs,
    counts: typing ? Object.fromEntries(Object.entries(byTab).map(([id, rows]) => [id, rows.length])) : {},
    loading: data.loading || (reports.state === "loading" && reports.items.length === 0),
    notes: [reports.state === "failed" ? m.listFailed : null, data.failed ? m.dataFailed : null].filter((note) => note !== null),
    /** The person closed the window while a report was still to open. */
    leave: cancelSwitch,
  };
}
