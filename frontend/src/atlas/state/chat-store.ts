// Chat store (R-30). Kept in memory only: a reload clears it, until there is a chat service.

import { create } from "zustand";

import {
  CHAT_AGENTS,
  CHAT_MODELS,
  findPassages,
  SAMPLE_DOCUMENTS,
  type Chat,
  type ChatDocument,
  type ChatMessage,
} from "@/atlas/domain/chat";
import { REQUEST_TOPICS, readChatRequest, reportCommandIn, type ChatRequest, type DataRequest } from "@/atlas/domain/report-plan";
import { FIRST_YEAR, LAST_YEAR, SOURCES, formatPeriod, parseEconomies, parseIndicators, type RequestFields } from "@/atlas/domain/request";
import { messages } from "@/atlas/platform/messages";
import { createAnswerWidgets, visualsNamed } from "@/atlas/registries/chat-answer-registry";
import { useDraftStore } from "@/atlas/state/draft-store";
import { useRequestStore } from "@/atlas/state/request-store";

const STEP_MS = 60;
// An answer is a longer reply, so several words arrive at a time.
const WORDS_PER_STEP = 3;
let timer: ReturnType<typeof setInterval> | undefined;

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
  clearMessages: (id: string) => void;
  deleteChat: (id: string) => void;
  runUndo: () => void;
  dismissUndo: () => void;
}

const first = emptyChat(SAMPLE_DOCUMENTS[0].id);

export const useChatStore = create<ChatState>()((set, get) => {
  const update = (id: string, change: (chat: Chat) => Chat) =>
    set((s) => ({ chats: s.chats.map((c) => (c.id === id ? change(c) : c)) }));

  /** Keeps a chat that is not archived selected, creating one if none is left. */
  const ensureActive = () => {
    const { chats, activeId } = get();
    if (chats.some((c) => c.id === activeId && !c.archived)) return;
    const next = chats.find((c) => !c.archived);
    if (next) set({ activeId: next.id });
    else get().newChat(null);
  };

  const settle = (status: "done" | "stopped", full?: string) => {
    const id = get().busyChatId;
    clearInterval(timer);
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

  return {
    documents: SAMPLE_DOCUMENTS,
    chats: [first],
    activeId: first.id,
    agent: CHAT_AGENTS[0],
    model: CHAT_MODELS[0],
    busyChatId: null,
    undo: null,
    setAgent: (agent) => set({ agent }),
    setModel: (model) => set({ model }),
    select: (activeId) => set({ activeId }),
    newChat: (documentId) => {
      const existing = get().chats.find((c) => !c.archived && !c.messages.length && c.documentId === documentId);
      if (existing) return set({ activeId: existing.id });
      const chat = emptyChat(documentId);
      set((s) => ({ chats: [chat, ...s.chats], activeId: chat.id }));
    },
    setDraft: (draft) => update(get().activeId, (c) => ({ ...c, draft })),
    patchChat: (id, patch) => {
      update(id, (c) => ({ ...c, ...patch }));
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
      if (!chat || !text || busyChatId) return;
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
      reply(chat.id);
    },
    retry: () => {
      const { chats, activeId, busyChatId } = get();
      const chat = chats.find((c) => c.id === activeId);
      const question = chat?.messages.findLast((m) => m.role === "user");
      if (!chat || !question || busyChatId) return;
      update(chat.id, (c) => ({ ...c, messages: c.messages.slice(0, -1) }));
      reply(chat.id);
    },
    stop: () => settle("stopped"),
    clearMessages: (id) => {
      if (get().busyChatId === id) settle("stopped");
      const old = get().chats.find((c) => c.id === id)?.messages ?? [];
      if (!old.length) return;
      update(id, (c) => ({ ...c, messages: [] }));
      set({
        undo: {
          label: messages.chatPage.cleared,
          run: () => update(id, (c) => ({ ...c, messages: [...old, ...c.messages] })),
        },
      });
    },
    deleteChat: (id) => {
      if (get().busyChatId === id) settle("stopped");
      const index = get().chats.findIndex((c) => c.id === id);
      const chat = get().chats[index];
      if (!chat) return;
      set((s) => ({ chats: s.chats.filter((c) => c.id !== id) }));
      ensureActive();
      set({
        undo: {
          label: messages.chatPage.deleted,
          run: () => {
            set((s) => ({ chats: s.chats.toSpliced(index, 0, chat) }));
            if (!chat.archived) set({ activeId: chat.id });
          },
        },
      });
    },
    runUndo: () => {
      get().undo?.run();
      set({ undo: null });
    },
    dismissUndo: () => set({ undo: null }),
  };
});
