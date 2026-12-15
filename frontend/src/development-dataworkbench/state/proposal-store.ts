// Proposal state (J1 step 6): what the assistant suggested for single widgets, and which dialog is
// open. Draft state, not view state (R-30): a proposal is report input until it is decided.
// SIMULATED: proposals are made in the browser by `simulateProposal` until C15 to C18 exist. Not
// written to the server and not kept across reloads.

import { create } from "zustand";

import { anatomyAfterProposal, anatomyOf } from "@/development-dataworkbench/domain/widget-anatomy";
import { isCurrentFor, simulateProposal, type WidgetProposal } from "@/development-dataworkbench/domain/widget-proposal";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";

export type DecideResult = "accepted" | "rejected" | "stale" | "missing";

interface ProposalState {
  /** Every proposal, oldest first. Rejected and accepted ones stay as history. */
  proposals: WidgetProposal[];
  /** The widget whose Refine dialog is open, or null. */
  requestingId: string | null;
  /** The proposal being compared, or null. */
  reviewingId: string | null;
  openRequest: (widgetId: string) => void;
  closeRequest: () => void;
  /** Makes a proposal for the widget and opens it for review. */
  propose: (widgetId: string, instruction: string) => void;
  openReview: (proposalId: string) => void;
  closeReview: () => void;
  /** Accept replaces the widget's content (a new version); reject keeps it as it is. Accept is
   *  refused ("stale") when the widget changed after the proposal was made. */
  decide: (proposalId: string, accept: boolean) => DecideResult;
}

export const useProposalStore = create<ProposalState>()((set, get) => ({
  proposals: [],
  requestingId: null,
  reviewingId: null,
  openRequest: (widgetId) => {
    // A widget has at most one pending proposal: Refine opens it instead of asking again.
    const pending = pendingFor(get().proposals, widgetId);
    if (pending) set({ reviewingId: pending.id, requestingId: null });
    else set({ requestingId: widgetId });
  },
  closeRequest: () => set({ requestingId: null }),
  propose: (widgetId, instruction) => {
    const widget = useDraftStore.getState().widgets.find((w) => w.id === widgetId);
    if (!widget || instruction.trim() === "") return;
    const proposal = simulateProposal(widget, instruction, crypto.randomUUID(), new Date().toISOString());
    set((state) => ({
      proposals: [...state.proposals, proposal],
      requestingId: null,
      reviewingId: proposal.id,
    }));
  },
  openReview: (proposalId) => set({ reviewingId: proposalId }),
  closeReview: () => set({ reviewingId: null }),
  decide: (proposalId, accept) => {
    const proposal = get().proposals.find((p) => p.id === proposalId);
    if (!proposal || proposal.status !== "pending") return "missing";
    const draft = useDraftStore.getState();
    const widget = draft.widgets.find((w) => w.id === proposal.widgetId);
    if (accept) {
      if (!widget) return "missing";
      if (!isCurrentFor(proposal, widget)) return "stale";
      draft.updateWidget(widget.id, {
        ...proposal.proposed,
        anatomy: anatomyAfterProposal(anatomyOf(widget), crypto.randomUUID()),
      });
    }
    const status = accept ? "accepted" : "rejected";
    const decidedAt = new Date().toISOString();
    set((state) => ({
      proposals: state.proposals.map((p) => (p.id === proposalId ? { ...p, status, decidedAt } : p)),
      reviewingId: null,
    }));
    return status;
  },
}));

export function pendingFor(proposals: readonly WidgetProposal[], widgetId: string): WidgetProposal | undefined {
  return proposals.find((p) => p.widgetId === widgetId && p.status === "pending");
}
