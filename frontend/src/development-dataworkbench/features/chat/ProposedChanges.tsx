import { useState } from "react";
import { useRouter } from "next/router";
import { ArrowRightLeft, CalendarRange, Globe2, Heading, PenLine, Trash2, type LucideIcon } from "lucide-react";

import { namesOfCodes } from "@/development-dataworkbench/domain/tile-map";
import { applyChanges, changedRequest, isMade } from "@/development-dataworkbench/live/apply-changes";
import { periodText, useLive } from "@/development-dataworkbench/live/backend";
import { buildReport } from "@/development-dataworkbench/live/report-chat";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import type { ApiChange } from "@/development-dataworkbench/services";
import { useDraftStore } from "@/development-dataworkbench/state/draft-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { parkOpenReport } from "@/development-dataworkbench/state/reports-store";
import { Button } from "@/components/ui/button";

import { FOCUS } from "./styles";

const c = messages.chatPage.changes;

function lineOf(one: ApiChange): { icon: LucideIcon; text: string } {
  switch (one.action) {
    case "chart_type":
      return { icon: ArrowRightLeft, text: c.actions.chart_type(one.title, messages.live.chartTypes[one.value]) };
    case "rename":
      return { icon: Heading, text: c.actions.rename(one.title, one.value) };
    case "rename_report":
      return { icon: Heading, text: c.actions.rename_report(one.value) };
    case "remove":
      return { icon: Trash2, text: c.actions.remove(one.title) };
    case "rewrite":
      return { icon: PenLine, text: c.actions.rewrite(one.title, one.value) };
    case "request":
      return one.period
        ? { icon: CalendarRange, text: c.actions.period(periodText(one.period)) }
        : { icon: Globe2, text: c.actions.economies(namesOfCodes(one.economies ?? []).join(", ")) };
  }
}

// The changes a reply proposes, with the one button that makes them (owner request 2026-12-21). Nothing
// changes before (R-12). Changes on the canvas can be undone there; what the report covers makes a new
// report, and the one that is open is kept.
export function ProposedChanges({ changes, reportId, compact }: { changes: readonly ApiChange[]; reportId: string | null; compact: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"open" | "working" | "applied">("open");
  const [failure, setFailure] = useState("");
  // Read again when the canvas changes, so a change that is already there says so.
  useDraftStore((store) => store.widgets);
  const report = useLive((store) => store.report);
  const rebuilds = changes.some((one) => one.action === "request");
  const made = state === "applied" || (report !== null && report.id === reportId && changes.every(isMade));

  async function apply() {
    setFailure("");
    setState("working");
    const reason = await applyChanges(changes, reportId);
    if (reason) {
      setFailure(reason);
      setState("open");
      return;
    }
    const next = changedRequest(changes);
    setState("applied");
    if (!next) return;
    parkOpenReport();
    if (compact) {
      useRequestStore.setState({ created: true, fields: next.fields });
      void buildReport(next.fields, next.plan);
    } else {
      useRequestStore.getState().startReport(next.fields, next.plan);
      void router.push({ pathname: ROUTES.workspace, query: { chat: "open" } });
    }
  }

  return (
    <section aria-label={c.label} className="rounded-[8px] border border-line bg-card">
      <ul className="flex flex-col divide-y divide-line px-3">
        {changes.map((one, at) => {
          const { icon: Icon, text } = lineOf(one);
          return (
            <li key={at} className="flex min-w-0 items-start gap-2.5 py-2.5 text-sm leading-5">
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-chosen" />
              <span className="min-w-0 break-words text-ink">{text}</span>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3 border-t border-line px-3 py-2.5">
        <Button type="button" size="sm" className={`pointer-coarse:min-h-11 ${FOCUS}`} disabled={made || state === "working"} onClick={() => void apply()}>
          {made ? c.applied : state === "working" ? c.applying : rebuilds ? c.rebuild : c.apply}
        </Button>
        <p role="status" className="min-w-0 flex-1 text-xs leading-5 text-error empty:hidden">
          {failure}
        </p>
      </div>
    </section>
  );
}
