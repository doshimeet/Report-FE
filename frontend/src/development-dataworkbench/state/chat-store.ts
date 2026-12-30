// Chat store (R-30). While the chats service is off, kept in memory only (a reload clears it) and
// the replies are simulated. With it live (NEXT_PUBLIC_API_LIVE=chats), each action also goes to the
// API: chats and their messages are saved, and the backend writes the replies (live/chat-live.ts).

import { create } from "zustand";

import {
  CHAT_LIVE,
  DOCUMENTS_LIVE,
  chatOf,
  documentOf,
  failureText,
  messageOf,
} from "@/development-dataworkbench/live/chat-live";
import { LIVE as CANVAS_LIVE, cancelSwitch, openReport, switchReport, useLive } from "@/development-dataworkbench/live/backend";
import {
  ApiError,
  addFromChat,
  clearChatMessages,
  createChat,
  deleteChat as deleteRemoteChat,
  getChatMessages,
  listChats,
  listDocuments,
  patchChat as patchRemoteChat,
  restoreChat,
  sendChatMessage,
  stopReply,
  subscribeReply,
  uploadDocument as uploadRemoteDocument,
  type ApiStep,
  type ChatEvent,
  type ChatPatch,
} from "@/development-dataworkbench/services";
import { useSessionStore } from "@/development-dataworkbench/state/session-store";

import type { Chat, ChatDocument, ChatMessage } from "@/development-dataworkbench/domain/chat";
import { REQUEST_TOPICS, type ChatRequest, type DataRequest } from "@/development-dataworkbench/domain/report-plan";
// The demo chat (R-37). Each use below is in a branch that live chat never takes.
import { CHAT_AGENTS, CHAT_MODELS, findPassages, SAMPLE_DOCUMENTS } from "@/development-dataworkbench/demo/chat";
import { readChatRequest, reportCommandIn } from "@/development-dataworkbench/demo/chat-request";
import { FIRST_YEAR, LAST_YEAR, SOURCES, formatPeriod, parseEconomies, parseIndicators, type RequestFields } from "@/development-dataworkbench/domain/request";
import { messages } from "@/development-dataworkbench/platform/messages";
import { createAnswerWidgets, visualsNamed } from "@/development-dataworkbench/demo/chat-answers";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

const STEP_MS = 60;
// An answer is a longer reply, so several words arrive at a time.
const WORDS_PER_STEP = 3;
let timer: ReturnType<typeof setInterval> | undefined;

// A reply whose connection drops is asked for again: the API makes it all the same. It is given up only after this long.
const REPLY_LIMIT_MS = 10 * 60_000;
const RECONNECT_MS = [500, 1000, 2000, 4000, 8000];

const newId = () => crypto.randomUUID();
const emptyChat = (documentId: string | null): Chat => ({
  id: newId(),
  title: "",
  documentId,
  updatedAt: Date.now(),
  archived: false,
  draft: "",
  report: null,
  messages: [],
});

const LIST = new Intl.ListFormat("en-GB", { type: "conjunction" });

const YEARS = formatPeriod(FIRST_YEAR, LAST_YEAR);

/** The answer in words: what the widgets under it show, where the data comes from, and what to do next. */
function answerText(
  request: DataRequest,
  context: { document: string | null; passages: number; widgets: number; update: boolean }
): string {
  const a = messages.chatPage.answer;
  const { topics } = messages.chatPage.plan;
  const { fields, assumed, fromReport } = request;
  const facts = factFor(fields);
  const names = (list: typeof assumed) => LIST.format(list.map((topic) => topics[topic].toLowerCase()));
  const sources = SOURCES.filter((s) => fields.sources.includes(s.id)).map((s) => s.label);
  return [
    (context.update ? a.updated : a.opening)(facts, messages.layout.widgets(context.widgets)),
    ...(request.limited ? [a.limited(YEARS)] : []),
    ...(assumed.length ? [a.assumed(names(assumed))] : []),
    ...(fromReport.length ? [a.fromReport(names(fromReport))] : []),
    a.sources(LIST.format(sources), context.document, context.passages),
    a.closing,
  ].join("\n");
}

const factFor = (fields: RequestFields) => ({
  economies: LIST.format(parseEconomies(fields.economies)),
  indicators: LIST.format(parseIndicators(fields.indicators)),
  period: fields.period,
});

/** The question in words: what is known so far, what is still open, and the next thing to answer. */
function questionText({ fields, question }: ChatRequest): string {
  const p = messages.chatPage.plan;
  if (!question) return "";
  const facts = factFor(fields);
  const known = REQUEST_TOPICS.some((topic) => facts[topic] !== "");
  return [
    question.unclear ? p.unclear(p.topics[question.topic].toLowerCase()) : known ? p.gathered : p.needed,
    ...REQUEST_TOPICS.map((topic, index) => `${index + 1}. ${p.fact(p.topics[topic], facts[topic])}`),
    `**${p.questions[question.topic]}** ${question.topic === "period" ? `${p.yearsAvailable(YEARS)} ` : ""}${p.answerHint}`,
  ].join("\n");
}

interface Undo {
  label: string;
  run: () => void;
}

interface ChatState {
  documents: ChatDocument[];
  chats: Chat[];
  activeId: string;
  agent: string;
  model: string;
  /** The one chat with a reply in progress. */
  busyChatId: string | null;
  undo: Undo | null;
  setAgent: (agent: string) => void;
  setModel: (model: string) => void;
  select: (id: string) => void;
  newChat: (documentId: string | null) => void;
  setDraft: (draft: string) => void;
  patchChat: (id: string, patch: Partial<Pick<Chat, "title" | "documentId" | "archived">>) => void;
  addDocument: (document: ChatDocument) => void;
  /** Sends the typed message, or `answer` (a chosen suggestion), which leaves the draft as it is.
   *  `besideReport`: sent with the report in view, so a new chat starts from its economies and years. */
  send: (answer?: string, besideReport?: boolean) => void;
  /** Remembers where widgets of a reply were added. */
  markAdded: (chatId: string, messageId: string, reportId: string, ids: Record<string, string>) => void;
  /** The report view beside the chat page. */
  reportOpen: boolean;
  setReportOpen: (open: boolean) => void;
  retry: () => void;
  stop: () => void;
  /** Live only: opens a new chat for a guided report on its way, with its request as the first message. */
  startReportChat: (request: string) => string;
  /** The report is made, or not: the chat goes on as the API's own, which says what was made. */
  finishReportChat: (chatId: string, end: { reportId: string | null; failure: string | null; steps: ApiStep[] }) => Promise<void>;
  clearMessages: (id: string) => void;
  deleteChat: (id: string) => void;
  runUndo: () => void;
  dismissUndo: () => void;
  /** What the API could not do, as the catalogue says it. Live only. */
  notice: string | null;
  dismissNotice: () => void;
  /** Live only: sends the file to the backend, which reads and indexes it (F1). */
  uploadDocument: (file: File) => Promise<boolean>;
  /** Live only: Add to report through the API (H10). `reportId` null makes a new report, which then
   *  opens on the live canvas. Returns the report's id on the server and the new widget id of each chat
   *  widget, or null when it failed. The caller records where they went (markAdded). */
  addLive: (
    chatId: string,
    messageId: string,
    widgetIds: string[],
    reportId: string | null
  ) => Promise<{ reportId: string; ids: Record<string, string> } | null>;
}

// Live: the samples are not offered, since the backend reads only what was uploaded.
const first = emptyChat(DOCUMENTS_LIVE ? null : SAMPLE_DOCUMENTS[0].id);

// The chat this browser tab is in (owner request 2026-12-14): opening the chat starts a new one, unless
// the tab is carrying on a chat it already had open (a reload, or back from the report). Kept in the
// tab's own sessionStorage, so another tab or a new visit starts fresh. Read once, before the store
// writes the tab's first, empty chat over it.
const TAB_CHAT_KEY = "dataworkbench.tab-chat";
const tabChat: string | null = (() => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage.getItem(TAB_CHAT_KEY);
  } catch {
    return null;
  }
})();

/** The report a chat belongs to, by its id on the server. */
function reportOfChat(chat: Chat): string | null {
  const places = chat.messages.flatMap((m) => (m.role === "assistant" ? Object.values(m.added ?? {}).flat() : []));
  return places.at(-1)?.reportId ?? chat.reportId ?? null;
}

/** The reply on its way from the API: its chat, the ids on the server, and how to stop its stream. */
let streaming: { chatId: string; remoteId: string | null; messageId: string; close: () => void } | null = null;

const noticeOf = (error: unknown, fallback: string) =>
  error instanceof ApiError && error.code ? failureText(error.code) : fallback;

export const useChatStore = create<ChatState>()((set, get) => {
  const update = (id: string, change: (chat: Chat) => Chat) =>
    set((s) => ({ chats: s.chats.map((c) => (c.id === id ? change(c) : c)) }));

  /** Keeps a chat that is not archived selected, creating one if none is left. */
  const ensureActive = () => {
    const { chats, activeId } = get();
    if (chats.some((c) => c.id === activeId && !c.archived)) return;
    const next = chats.find((c) => !c.archived);
    if (next) get().select(next.id);
    else get().newChat(null);
  };

  const settle = (status: "done" | "stopped", full?: string) => {
    const id = get().busyChatId;
    clearInterval(timer);
    streaming?.close();
    streaming = null;
    if (!id) return;
    update(id, (c) => ({
      ...c,
      messages: c.messages.map((m) =>
        m.role === "assistant" && m.status === "streaming"
          ? {
              ...m,
              status,
              text: full ?? (m.text || messages.chatPage.stoppedEmpty),
              quotes: status === "done" ? m.quotes : [],
            }
          : m
      ),
    }));
    set({ busyChatId: null });
  };

  // An answer needs at least its economies, indicators and years (owner request 2026-12-12): while one
  // is missing, the reply asks for it, one at a time, with suggested answers. Then it answers in the
  // chat with the data as widgets, each ready to add to a report; it never sends the person to another
  // screen. A message about the report itself opens it beside the chat. SIMULATED: both are worked out
  // from the messages (domain/report-plan.ts) until there is a backend.
  const reply = (chatId: string) => {
    const { chats, documents, agent, model } = get();
    const chat = chats.find((c) => c.id === chatId);
    const documentId = chat?.documentId;
    const said = (chat?.messages ?? []).flatMap((m) => (m.role === "user" ? [m.text] : []));
    const command = reportCommandIn(said.at(-1) ?? "");
    const asked = said.filter((text) => reportCommandIn(text) === null);
    const chosen = documents.find((d) => d.id === documentId);
    const open = useRequestStore.getState();
    const request = readChatRequest(
      asked,
      chosen?.content ?? "",
      chosen !== undefined && !chosen.id.startsWith("sample-"),
      chat?.report ?? null
    );
    // Once the answers have moved on from the first message, a report made from them is named after them.
    const fields =
      request.restated || chat?.report
        ? { ...request.fields, request: messages.chatPage.plan.request(factFor(request.fields)) }
        : request.fields;
    const data = command ? null : request.data;
    const widgets = data ? createAnswerWidgets(fields, visualsNamed(asked.at(-1) ?? "")) : [];
    const quotes = data
      ? findPassages(asked.join(" "), documentId ? documents.filter((d) => d.id === documentId) : documents)
      : [];
    const hasReport = open.created || useDraftStore.getState().widgets.length > 0;
    const full = command
      ? hasReport
        ? messages.chatPage.report.reply[command]
        : messages.chatPage.report.none
      : data
        ? answerText(data, {
            document: chosen?.name ?? null,
            passages: quotes.length,
            widgets: widgets.length,
            update: chat?.messages.some((m) => m.role === "assistant" && m.widgets) ?? false,
          })
        : questionText(request);
    const message: ChatMessage = {
      id: newId(),
      role: "assistant",
      at: Date.now(),
      agent,
      model,
      text: "",
      quotes,
      ...(data ? { widgets, fields } : {}),
      question: command ? undefined : (request.question ?? undefined),
      report: command && hasReport ? command : undefined,
      status: "streaming",
    };
    update(chatId, (c) => ({ ...c, messages: [...c.messages, message] }));
    set({ busyChatId: chatId, ...(command === "view" && hasReport ? { reportOpen: true } : {}) });
    const words = full.split(/(?<= )/);
    let shown = 0;
    timer = setInterval(() => {
      shown += WORDS_PER_STEP;
      if (shown >= words.length) return settle("done", full);
      update(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === message.id ? { ...m, text: words.slice(0, shown).join("") } : m)),
      }));
    }, STEP_MS);
  };

  // --- Live (the chats service on). Each change shows at once and is then sent; what the API refuses
  // is said in `notice`.

  const report = (error: unknown, fallback = messages.chatPage.live.actionFailed) =>
    set({ notice: noticeOf(error, fallback) });

  /** The document a chat sends: only one the API holds. */
  const remoteDocument = (documentId: string | null | undefined) => (DOCUMENTS_LIVE ? (documentId ?? null) : null);

  /** Reads a chat's messages from the API, once. */
  const openMessages = async (id: string) => {
    const chat = get().chats.find((c) => c.id === id);
    if (!chat?.remoteId || chat.loaded) return;
    try {
      const list = await getChatMessages(chat.remoteId);
      const last = list.at(-1);
      const making = last?.role === "assistant" && last.status === "streaming" ? last : null;
      const follow = making !== null && get().busyChatId === null;
      // While another reply is on its way, one still being made is read again when the chat is next opened.
      update(id, (c) => ({ ...c, loaded: making === null || follow, messages: list.map(messageOf) }));
      if (making && follow) {
        set({ busyChatId: id });
        followReply(id, chat.remoteId, making.id, Date.parse(making.at) || Date.now());
      }
    } catch (error) {
      report(error, messages.chatPage.live.loadFailed);
    }
  };

  /** The canvas and the report view follow the chat (owner request 2026-12-23): the report its widgets last
   *  went into, or the one it was started for. A chat with neither leaves the canvas as it is. */
  const showReportOf = async (id: string) => {
    if (!CANVAS_LIVE) return;
    cancelSwitch();
    await openMessages(id);
    const { chats, activeId } = get();
    const chat = chats.find((c) => c.id === id);
    if (!chat || activeId !== id || chat.preparing) return;
    const reportId = reportOfChat(chat);
    if (reportId && !(await switchReport(reportId)) && get().activeId === id) set({ notice: messages.chatPage.live.reportGone });
  };

  /** The chat on the server, made on its first message. Beside the live canvas, it names that report. */
  const ensureRemote = async (id: string): Promise<string> => {
    const chat = get().chats.find((c) => c.id === id);
    if (chat?.remoteId) return chat.remoteId;
    const made = await createChat({
      report_id: CANVAS_LIVE ? (useLive.getState().report?.id ?? null) : null,
      document_id: remoteDocument(chat?.documentId),
    });
    update(id, (c) => ({ ...c, remoteId: made.id, reportId: made.report_id, loaded: true }));
    return made.id;
  };

  /** Changes the reply on its way, found by its id. */
  const patchReply = (chatId: string, messageId: string, change: (m: ChatMessage & { role: "assistant" }) => ChatMessage) =>
    update(chatId, (c) => ({
      ...c,
      messages: c.messages.map((m) => (m.id === messageId && m.role === "assistant" ? change(m) : m)),
    }));

  /** The reply ends: as the API holds it (done), or with why it failed. */
  const finish = (chatId: string, messageId: string, done: ChatMessage | null, code?: string | null) => {
    streaming?.close();
    streaming = null;
    update(chatId, (c) => ({
      ...c,
      updatedAt: Date.now(),
      messages: c.messages.map((m) =>
        m.id !== messageId || m.role !== "assistant"
          ? m
          : (done ?? { ...m, status: "stopped", text: failureText(code), quotes: [] })
      ),
    }));
    set({ busyChatId: null });
  };

  /** Follows a reply until it is done, also when its connection drops. Each stream sends the reply from its start. */
  const followReply = (chatId: string, remoteId: string, messageId: string, since: number) => {
    let tries = 0;
    let wait: ReturnType<typeof setTimeout> | undefined;
    let stop = () => {};
    const current = () => streaming?.messageId === messageId;
    const again = (error: ApiError | null) => {
      if (!current()) return;
      stop();
      // Refused, such as for a chat that was deleted: asking again gives the same answer.
      if (error && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429) {
        return finish(chatId, messageId, null, error.code);
      }
      if (Date.now() - since >= REPLY_LIMIT_MS) return finish(chatId, messageId, null, "connection_lost");
      wait = setTimeout(open, RECONNECT_MS[Math.min(tries++, RECONNECT_MS.length - 1)]);
    };
    const open = () => {
      let text = "";
      const onEvent = (event: ChatEvent) => {
        if (!current()) return;
        switch (event.event) {
          case "steps":
            return patchReply(chatId, messageId, (m) => ({ ...m, steps: event.data }));
          case "token":
            text += event.data.text;
            return patchReply(chatId, messageId, (m) => ({ ...m, text }));
          case "question":
            return patchReply(chatId, messageId, (m) => ({ ...m, question: event.data }));
          case "quotes":
            return patchReply(chatId, messageId, (m) => ({
              ...m,
              quotes: event.data.map((q) => ({ text: q.text, source: q.source, verdict: q.verdict })),
            }));
          case "widgets":
            // Drawn with the whole message, once it is done: a widget needs the request it answers.
            return;
          case "done":
            return finish(chatId, messageId, messageOf(event.data));
          case "error":
            // The stream reached its own time limit. The reply is still being made.
            if (event.data.code === "timeout") return again(null);
            return finish(chatId, messageId, null, event.data.code);
        }
      };
      stop = subscribeReply(remoteId, messageId, onEvent, again);
    };
    streaming = {
      chatId,
      remoteId,
      messageId,
      close: () => {
        clearTimeout(wait);
        stop();
      },
    };
    open();
  };

  /** H6: sends the message and follows the reply's stream. The user's message is already on show. */
  const replyLive = async (chatId: string, text: string) => {
    const { agent, model } = get();
    let messageId = newId();
    update(chatId, (c) => ({
      ...c,
      messages: [
        ...c.messages,
        { id: messageId, role: "assistant", at: Date.now(), agent, model, text: "", quotes: [], status: "streaming" },
      ],
    }));
    set({ busyChatId: chatId });
    try {
      const remoteId = await ensureRemote(chatId);
      const chat = get().chats.find((c) => c.id === chatId);
      const sent = await sendChatMessage(remoteId, { text, document_id: remoteDocument(chat?.documentId) });
      // Stopped while it was sent: the API stops it too.
      if (get().busyChatId !== chatId) {
        void stopReply(remoteId, sent.message_id).catch(() => {});
        return;
      }
      const local = messageId;
      messageId = sent.message_id;
      patchReply(chatId, local, (m) => ({ ...m, id: messageId }));
      followReply(chatId, remoteId, messageId, Date.now());
    } catch (error) {
      finish(chatId, messageId, null, error instanceof ApiError ? error.code : null);
    }
  };

  /** Sends a change of the chat's own fields (H3). A chat not on the server yet has nothing to change. */
  const sendPatch = (id: string, patch: Partial<Pick<Chat, "title" | "documentId" | "archived">>) => {
    const remoteId = get().chats.find((c) => c.id === id)?.remoteId;
    if (!remoteId) return;
    const body: ChatPatch = {};
    if (patch.title !== undefined) body.title = patch.title;
    if (patch.archived !== undefined) body.archived = patch.archived;
    if (patch.documentId !== undefined && DOCUMENTS_LIVE) body.document_id = patch.documentId;
    if (Object.keys(body).length > 0) void patchRemoteChat(remoteId, body).catch((error) => report(error));
  };

  /** H1: the pages after the first, so that every chat is in the list and its search finds it. `opened` is the
   *  chat shown after the first page. */
  const loadOlder = async (load: number, opened: string, lists: { archived: boolean; cursor: string | null }[]) => {
    try {
      for (const list of lists) {
        let cursor = list.cursor;
        while (cursor) {
          const page = await listChats(list.archived, cursor);
          if (load !== loads) return;
          set((s) => {
            // A chat used meanwhile moves up the list of the API, so a later page can name one again.
            const have = new Set(s.chats.map((c) => c.remoteId ?? c.id));
            return { chats: [...s.chats, ...page.items.filter((c) => !have.has(c.id)).map(chatOf)] };
          });
          cursor = page.nextCursor;
        }
      }
      // The chat this tab had open before a reload was not on the first page: it carries on, unless a chat was begun.
      const { chats, activeId } = get();
      const blank = chats.find((c) => c.id === opened && !c.remoteId && c.messages.length === 0 && !c.draft);
      const before = tabChat ? chats.find((c) => c.remoteId === tabChat && !c.archived) : undefined;
      if (blank && before && activeId === opened) {
        set({ activeId: before.id });
        await openMessages(before.id);
      }
    } catch (error) {
      if (load === loads) report(error, messages.chatPage.live.loadFailed);
    }
  };

  /** H1 and F2: the person's chats and documents. A chat begun before they came stays. */
  let loads = 0;
  const loadLive = async () => {
    // Another person signing in starts a load of their own, and this one adds nothing more.
    const load = ++loads;
    try {
      const [open, archived] = await Promise.all([listChats(false), listChats(true)]);
      if (load !== loads) return;
      const remote = [...open.items, ...archived.items].map(chatOf);
      set((s) => {
        const local = s.chats.filter((c) => !c.remoteId && (c.messages.length > 0 || c.draft));
        const chats = [...local, ...remote];
        // The chat this tab is in carries on: one begun here before the list came, or the one the tab
        // had open before a reload. Otherwise a new, empty chat opens; the others stay in Chats.
        const carried =
          chats.find((c) => c.id === s.activeId && !c.archived) ??
          (tabChat ? chats.find((c) => !c.archived && (c.id === tabChat || c.remoteId === tabChat)) : undefined);
        if (carried) return { chats, activeId: carried.id };
        const fresh = emptyChat(null);
        return { chats: [fresh, ...chats], activeId: fresh.id };
      });
      const opened = get().activeId;
      void loadOlder(load, opened, [
        { archived: false, cursor: open.nextCursor },
        { archived: true, cursor: archived.nextCursor },
      ]);
      await openMessages(opened);
    } catch (error) {
      report(error, messages.chatPage.live.loadFailed);
    }
    if (DOCUMENTS_LIVE) {
      try {
        set({ documents: (await listDocuments()).map(documentOf) });
      } catch (error) {
        report(error, messages.chatPage.live.loadFailed);
      }
    }
  };

  if (CHAT_LIVE && typeof window !== "undefined") {
    // Read once a person is signed in and allowed in (GET /me), and again for another person: the
    // chats are theirs. Before that a call would carry no token.
    let person: string | null = null;
    const load = (state: ReturnType<typeof useSessionStore.getState>) => {
      const id = state.access === "granted" ? state.user?.id : undefined;
      if (!id || id === person) return;
      if (person !== null) {
        // Another person: nothing of the one before stays.
        settle("stopped");
        const fresh = emptyChat(null);
        set({ chats: [fresh], activeId: fresh.id, documents: DOCUMENTS_LIVE ? [] : SAMPLE_DOCUMENTS, undo: null, notice: null });
      }
      person = id;
      void loadLive();
    };
    useSessionStore.subscribe(load);
    queueMicrotask(() => load(useSessionStore.getState()));
  }

  return {
    documents: DOCUMENTS_LIVE ? [] : SAMPLE_DOCUMENTS,
    chats: [first],
    activeId: first.id,
    // Live chat has no choice of agent or model: the API names both on each reply, so a reply being
    // made shows none until it does.
    agent: CHAT_LIVE ? "" : CHAT_AGENTS[0],
    model: CHAT_LIVE ? "" : CHAT_MODELS[0],
    busyChatId: null,
    undo: null,
    setAgent: (agent) => set({ agent }),
    setModel: (model) => set({ model }),
    select: (activeId) => {
      set({ activeId });
      if (CHAT_LIVE) void showReportOf(activeId);
    },
    newChat: (documentId) => {
      cancelSwitch();
      // Reuse a chat only when it is known to be empty: a chat from the server has no messages
      // until they are read, and may well have some (live chat).
      const existing = get().chats.find(
        (c) => !c.archived && !c.messages.length && (!c.remoteId || c.loaded) && c.documentId === documentId
      );
      if (existing) return set({ activeId: existing.id });
      const chat = emptyChat(documentId);
      set((s) => ({ chats: [chat, ...s.chats], activeId: chat.id }));
    },
    setDraft: (draft) => update(get().activeId, (c) => ({ ...c, draft })),
    patchChat: (id, patch) => {
      update(id, (c) => ({ ...c, ...patch }));
      if (CHAT_LIVE) sendPatch(id, patch);
      ensureActive();
    },
    addDocument: (document) => {
      set((s) => ({ documents: [document, ...s.documents] }));
      get().newChat(document.id);
    },
    reportOpen: false,
    setReportOpen: (reportOpen) => set({ reportOpen }),
    markAdded: (chatId, messageId, reportId, ids) =>
      update(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) => {
          if (m.id !== messageId || m.role !== "assistant") return m;
          const added = { ...m.added };
          for (const [id, widgetId] of Object.entries(ids)) added[id] = [...(added[id] ?? []), { reportId, widgetId }];
          return { ...m, added };
        }),
      })),
    send: (answer, besideReport = false) => {
      const { chats, activeId, busyChatId } = get();
      const chat = chats.find((c) => c.id === activeId);
      const text = (answer ?? chat?.draft)?.trim();
      if (!chat || !text || busyChatId || chat.preparing) return;
      const open = useRequestStore.getState();
      const beside = besideReport && open.created ? { economies: open.fields.economies, period: open.fields.period } : null;
      update(chat.id, (c) => ({
        ...c,
        draft: answer === undefined ? "" : c.draft,
        title: c.title || text.slice(0, 60),
        updatedAt: Date.now(),
        report: c.messages.length > 0 ? c.report : beside,
        messages: [...c.messages, { id: newId(), role: "user", at: Date.now(), text }],
      }));
      if (CHAT_LIVE) void replyLive(chat.id, text);
      else reply(chat.id);
    },
    retry: () => {
      const { chats, activeId, busyChatId } = get();
      const chat = chats.find((c) => c.id === activeId);
      const question = chat?.messages.findLast((m) => m.role === "user");
      if (!chat || !question || busyChatId) return;
      update(chat.id, (c) => ({ ...c, messages: c.messages.slice(0, -1) }));
      // Live: the question is sent again, as the API has no retry of its own. The failed reply stays
      // in the chat on the server (OPEN: a retry endpoint, docs/api/data360-integration.md Q-D11).
      if (CHAT_LIVE) void replyLive(chat.id, question.text);
      else reply(chat.id);
    },
    startReportChat: (request) => {
      cancelSwitch();
      const id = newId();
      const at = Date.now();
      const chat: Chat = {
        ...emptyChat(null),
        id,
        title: request.slice(0, 60),
        preparing: true,
        messages: [
          { id: newId(), role: "user", at, text: request },
          { id: newId(), role: "assistant", at, agent: "report-assistant", model: "", text: "", quotes: [], status: "streaming" },
        ],
      };
      // A new, empty chat that was open is not needed any more.
      set((s) => ({ chats: [chat, ...s.chats.filter((c) => c.remoteId || c.messages.length > 0 || c.draft)], activeId: id }));
      return id;
    },
    finishReportChat: async (id, { reportId, failure, steps }) => {
      const say = (text: string) =>
        update(id, (c) => ({
          ...c,
          preparing: false,
          reportId,
          messages: c.messages.map((m) => (m.role === "assistant" && m.status === "streaming" ? { ...m, text, steps, status: "done" as const } : m)),
        }));
      if (failure !== null || !reportId) return say(messages.chatPage.notMade(failure ?? ""));
      try {
        const made = await createChat({ report_id: reportId, document_id: null, introduce: true });
        const said = (await getChatMessages(made.id)).map(messageOf);
        update(id, (c) => ({ ...c, title: made.title || c.title, remoteId: made.id, loaded: true, reportId, preparing: false, updatedAt: Date.now(), messages: said }));
      } catch (error) {
        // The report is there all the same. The next message makes the chat on the server.
        say(messages.chatPage.madeOnly);
        report(error);
      }
    },
    stop: () => {
      const live = streaming;
      if (CHAT_LIVE && live?.remoteId) void stopReply(live.remoteId, live.messageId).catch(() => {});
      settle("stopped");
    },
    clearMessages: (id) => {
      if (get().busyChatId === id) get().stop();
      const chat = get().chats.find((c) => c.id === id);
      const old = chat?.messages ?? [];
      if (!old.length) return;
      update(id, (c) => ({ ...c, messages: [] }));
      if (CHAT_LIVE) {
        // The API has no way to bring cleared messages back, so there is no Undo (OPEN: Q-D11).
        if (chat?.remoteId) void clearChatMessages(chat.remoteId).catch((error) => report(error));
        set({ undo: null, notice: messages.chatPage.cleared });
        return;
      }
      set({
        undo: {
          label: messages.chatPage.cleared,
          run: () => update(id, (c) => ({ ...c, messages: [...old, ...c.messages] })),
        },
      });
    },
    deleteChat: (id) => {
      if (get().busyChatId === id) get().stop();
      const index = get().chats.findIndex((c) => c.id === id);
      const chat = get().chats[index];
      if (!chat) return;
      set((s) => ({ chats: s.chats.filter((c) => c.id !== id) }));
      ensureActive();
      // Live: a soft delete on the server (H4), so Undo can restore it.
      if (CHAT_LIVE && chat.remoteId) void deleteRemoteChat(chat.remoteId).catch((error) => report(error));
      set({
        undo: {
          label: messages.chatPage.deleted,
          run: () => {
            set((s) => ({ chats: s.chats.toSpliced(index, 0, chat) }));
            if (!chat.archived) get().select(chat.id);
            if (CHAT_LIVE && chat.remoteId) void restoreChat(chat.remoteId).catch((error) => report(error));
          },
        },
      });
    },
    runUndo: () => {
      get().undo?.run();
      set({ undo: null });
    },
    dismissUndo: () => set({ undo: null }),
    notice: null,
    dismissNotice: () => set({ notice: null }),
    uploadDocument: async (file) => {
      try {
        const document = documentOf(await uploadRemoteDocument(file));
        set((s) => ({ documents: [document, ...s.documents] }));
        get().newChat(document.id);
        return true;
      } catch (error) {
        report(error, messages.chatPage.live.uploadFailed);
        return false;
      }
    },
    addLive: async (chatId, messageId, widgetIds, reportId) => {
      const remoteId = get().chats.find((c) => c.id === chatId)?.remoteId;
      if (!remoteId) return null;
      try {
        const result = await addFromChat(reportId ?? "new", {
          chat_id: remoteId,
          message_id: messageId,
          widget_ids: widgetIds,
          page_id: null,
          // A new report is a document, not only the widgets (owner request 2026-12-22).
          ...(reportId ? {} : { organize: true }),
        });
        // A chat with no report yet belongs to this one from now on.
        update(chatId, (c) => ({ ...c, reportId: c.reportId ?? result.report_id }));
        useViewStore.setState({ seenIds: result.widgets.map(({ id }) => id) });
        // The report goes on the canvas, or is read again there, so the new widgets show.
        if (CANVAS_LIVE) await openReport(result.report_id);
        // The API returns the new widgets in the order of widget_ids.
        const ids = Object.fromEntries(widgetIds.map((id, index) => [id, result.widgets[index]?.id ?? ""]));
        return { reportId: result.report_id, ids };
      } catch (error) {
        report(error);
        return null;
      }
    },
  };
});

// Remembers the chat this tab is in (TAB_CHAT_KEY), by its id on the server once it has one.
if (typeof window !== "undefined") {
  useChatStore.subscribe((state) => {
    const chat = state.chats.find((c) => c.id === state.activeId);
    if (!chat) return;
    try {
      window.sessionStorage.setItem(TAB_CHAT_KEY, chat.remoteId ?? chat.id);
    } catch {
      // Storage refused (private mode): the next visit simply starts a new chat.
    }
  });
}
