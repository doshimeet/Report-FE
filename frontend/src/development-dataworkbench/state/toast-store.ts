// The pop-up that says what was just done (owner request 2026-12-22). One at a time: a new one takes the
// place of the one before. View state only.

import { create } from "zustand";

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; onSelect: () => void };
}

interface ToastState {
  toast: Toast | null;
  show: (toast: Omit<Toast, "id">) => void;
  dismiss: () => void;
}

let last = 0;

export const useToastStore = create<ToastState>()((set) => ({
  toast: null,
  show: (toast) => set({ toast: { ...toast, id: (last += 1) } }),
  dismiss: () => set({ toast: null }),
}));
