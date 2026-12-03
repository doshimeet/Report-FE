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
import { messages } from "@/atlas/platform/messages";

const STEP_MS = 60;
let timer: ReturnType<typeof setInterval> | undefined;

const newId = () => crypto.randomUUID();
const emptyChat = (documentId: string | null): Chat => ({
  id: newId(),
  title: "",
  documentId,
  updatedAt: Date.now(),
  archived: false,
  draft: "",
  messages: [],
});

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
  send: () => void;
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

  const reply = (chatId: string, question: string) => {
    const { chats, documents, agent, model } = get();
    const documentId = chats.find((c) => c.id === chatId)?.documentId;
    const quotes = findPassages(question, documentId ? documents.filter((d) => d.id === documentId) : documents);
    const full = quotes.length ? messages.chatPage.found(quotes.length) : messages.chatPage.notFound;
    const message: ChatMessage = {
      id: newId(),
      role: "assistant",
      at: Date.now(),
      agent,
      model,
      text: "",
      quotes,
      status: "streaming",
    };
    update(chatId, (c) => ({ ...c, messages: [...c.messages, message] }));
    set({ busyChatId: chatId });
    const words = full.split(" ");
    let shown = 0;
    timer = setInterval(() => {
      shown += 1;
      if (shown >= words.length) return settle("done", full);
      update(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === message.id ? { ...m, text: words.slice(0, shown).join(" ") } : m)),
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
    send: () => {
      const { chats, activeId, busyChatId } = get();
      const chat = chats.find((c) => c.id === activeId);
      const text = chat?.draft.trim();
      if (!chat || !text || busyChatId) return;
      update(chat.id, (c) => ({
        ...c,
        draft: "",
        title: c.title || text.slice(0, 60),
        updatedAt: Date.now(),
        messages: [...c.messages, { id: newId(), role: "user", at: Date.now(), text }],
      }));
      reply(chat.id, text);
    },
    retry: () => {
      const { chats, activeId, busyChatId } = get();
      const chat = chats.find((c) => c.id === activeId);
      const question = chat?.messages.findLast((m) => m.role === "user");
      if (!chat || !question || busyChatId) return;
      update(chat.id, (c) => ({ ...c, messages: c.messages.slice(0, -1) }));
      reply(chat.id, question.text);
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
