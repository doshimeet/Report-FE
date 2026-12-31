import { create } from "zustand";
import type { LucideIcon } from "lucide-react";

import type { ExportFormat } from "@/development-dataworkbench/domain/report-export";

/** The search window of the workbench (owner request 2026-12-30). UI-only. */
export const useSearchStore = create<{
  open: boolean;
  /** Where the focus was, to go back to when nothing was chosen. */
  from: Element | null;
  setOpen: (open: boolean) => void;
  /** Goes up each time the search shows a chat, so a narrow chat page puts the conversation in view. */
  chatsShown: number;
  chatShown: () => void;
}>()((set) => ({
  open: false,
  from: null,
  setOpen: (open) => set(open ? { open, from: document.activeElement } : { open }),
  chatsShown: 0,
  chatShown: () => set((state) => ({ chatsShown: state.chatsShown + 1 })),
}));

/** What the canvas lends the search while it is on the screen: what its report holds, and what can be done there. */
export interface CanvasSearch {
  pages: { number: number }[];
  widgets: { id: string; title: string; text: string; page: number | null; hidden: boolean; kind: string; Icon: LucideIcon }[];
  showPage: (index: number) => void;
  showWidget: (id: string) => void;
  /** Null when there is no report to preview. */
  preview: (() => void) | null;
  settings: (() => void) | null;
  download: (format: ExportFormat) => void;
  /** Why nothing can be downloaded now, or null. */
  downloadLocked: string | null;
  /** Adds a chart of an indicator, or null when the report takes none now. */
  addIndicator: ((indicator: { database: string; id: string }) => Promise<boolean>) | null;
}

// Made only when the window opens, so an edit on the canvas costs the search nothing.
let lend: (() => CanvasSearch) | null = null;
export const lendCanvas = (read: (() => CanvasSearch) | null) => {
  lend = read;
};
export const readCanvas = () => lend?.() ?? null;
