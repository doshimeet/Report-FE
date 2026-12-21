// A guided report and its chat (owner request 2026-12-21): the chat opens with the request at once, lists
// the steps while the report is made, and then says what was made, ready for changes.

import type { RequestFields } from "@/development-dataworkbench/domain/request";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import type { PagePlan } from "@/development-dataworkbench/state/request-store";

import { startGuided, useLive } from "./backend";
import { CHAT_LIVE } from "./chat-live";

export async function buildReport(fields: RequestFields, plan: PagePlan): Promise<void> {
  const chatId = CHAT_LIVE ? useChatStore.getState().startReportChat(fields.request) : null;
  // The steps are gone from the canvas once the report is there, so they are kept for the chat.
  let steps = useLive.getState().building?.steps ?? [];
  const unwatch = useLive.subscribe((state) => {
    if (state.building) steps = state.building.steps;
  });
  const before = useLive.getState().report?.id;
  const made = await startGuided(fields, plan);
  unwatch();
  if (!chatId) return;
  const { report, notice } = useLive.getState();
  await useChatStore.getState().finishReportChat(chatId, {
    reportId: report && report.id !== before ? report.id : null,
    failure: made ? null : (notice ?? ""),
    steps,
  });
}
