// Kill switch (R-30): UI-side and simulated. When on, no new generation or finalise can start. The
// real switch is a server-side control (open contract, R-39).

import { create } from "zustand";

interface SpendState {
  killed: boolean;
  setKilled: (killed: boolean) => void;
}

export const useSpendStore = create<SpendState>()((set) => ({
  killed: false,
  setKilled: (killed) => set({ killed }),
}));
