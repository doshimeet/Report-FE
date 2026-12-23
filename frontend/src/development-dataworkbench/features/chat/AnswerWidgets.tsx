import { ArrowRight, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/router";
import { memo, useEffect, useRef, useState } from "react";

import type { RequestFields } from "@/development-dataworkbench/domain/request";
import { cardToneFor, widgetHeight, type WidgetKind, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import { WidgetBody } from "@/development-dataworkbench/features/editor/WidgetBody";
import { WidgetShell } from "@/development-dataworkbench/features/widget-shell/WidgetShell";
import { LIVE as CANVAS_LIVE, openListed, useLive } from "@/development-dataworkbench/live/backend";
import { CHAT_LIVE } from "@/development-dataworkbench/live/chat-live";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useChatStore } from "@/development-dataworkbench/state/chat-store";
import {
  addToReport,
  startEmptyReport,
  useReportList,
  type ReportEntry,
} from "@/development-dataworkbench/state/reports-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useToastStore } from "@/development-dataworkbench/state/toast-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { FOCUS } from "./styles";

const m = messages.chatPage;
const r = m.report;

// PROPOSED (R-35): a widget's height in the conversation. A map needs room; key figures need little.
const HEIGHTS: Partial<Record<WidgetKind, number>> = { map: 440, "live-map": 440, stats: 260, datatable: 260 };
const HEIGHT = 340;
/** A widget of several elements is as high as they need, as on the canvas. */
const heightOf = (widget: WidgetModel) => (widget.content.kind === "live-combined" ? widgetHeight(widget) : (HEIGHTS[widget.content.kind] ?? HEIGHT));

/** Opens a report where the person is: on the canvas in the workspace, beside the chat elsewhere. */
async function showReport(reportId: string, widgetId: string | null, compact: boolean) {
  if (!(await openListed(reportId))) return;
  if (compact) useViewStore.getState().select(widgetId);
  else useChatStore.getState().setReportOpen(true);
  if (widgetId) useViewStore.getState().requestReveal(widgetId);
}

/** The workspace with this conversation beside the canvas. */
export function useOpenWorkspace() {
  const router = useRouter();
  return () => {
    useViewStore.setState({ depthMenuCollapsed: false });
    void router.push({ pathname: ROUTES.workspace, query: { chat: "open" } });
  };
}

type Added = Record<string, { reportId: string; widgetId: string }[]>;

/** Where the widgets are in a report, as long as they are still there. */
const placesIn = (report: ReportEntry, widgets: readonly WidgetModel[], added: Added) =>
  widgets.flatMap((widget) =>
    (added[widget.id] ?? []).filter((place) => place.reportId === report.id && report.widgetIds.includes(place.widgetId)).slice(-1)
  );

/** Add to report, for one widget or all of an answer's. With several reports it asks which one; once
 *  added, it says where and offers View report. */
function AddToReport({
  widgets,
  label,
  name,
  added,
  compact,
  focused,
  onAdd,
}: {
  widgets: WidgetModel[];
  label: string;
  /** What is added, for the button's accessible name. */
  name: string;
  added: Added;
  compact: boolean;
  /** Just added: View report takes the focus once it is there. */
  focused: boolean;
  onAdd: (reportId: string | null) => void;
}) {
  const reports = useReportList();
  const viewButton = useRef<HTMLButtonElement>(null);
  const holding = reports.filter((report) => placesIn(report, widgets, added).length === widgets.length);
  const shown = holding.find((report) => report.open) ?? holding[0];
  // A finalised report takes no more widgets, so it is not offered; with no other report, a new one is made.
  const closed = useLive((state) => state.report?.status === "finalised");
  const free = reports.filter((report) => !holding.includes(report) && !(closed && report.open));

  // Add to report turns into View report, so focus goes to the button that takes its place.
  useEffect(() => {
    if (focused && shown) viewButton.current?.focus();
  }, [focused, shown]);

  const choice = (trigger: React.ReactNode) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-80" onCloseAutoFocus={(event) => focused && event.preventDefault()}>
        <DropdownMenuLabel>{r.choose}</DropdownMenuLabel>
        {free.map((report) => (
          <DropdownMenuItem key={report.id} onSelect={() => onAdd(report.id)}>
            <span className="truncate">{report.title}</span>
          </DropdownMenuItem>
        ))}
        {free.length > 0 ? <DropdownMenuSeparator /> : null}
        <DropdownMenuItem onSelect={() => onAdd(null)}>
          <Plus aria-hidden />
          {r.newReport}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (shown) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="min-w-0 truncate text-sm text-ink-muted">{r.added(shown.title)}</span>
        <Button
          ref={viewButton}
          type="button"
          size="sm"
          aria-label={r.viewOf(name)}
          className={`rounded-full font-bold ${FOCUS}`}
          onClick={() => void showReport(shown.id, placesIn(shown, widgets, added)[0]?.widgetId ?? null, compact)}
        >
          {r.view}
          <ArrowRight aria-hidden className="rtl:rotate-180" />
        </Button>
        {choice(
          <Button type="button" size="sm" variant="ghost" className={`rounded-full ${FOCUS}`}>
            {r.addAnother}
          </Button>
        )}
      </div>
    );
  }
  const button = (onClick?: () => void) => (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-label={r.addLabel(name)}
      className={`self-start rounded-full bg-card font-semibold ${FOCUS}`}
      onClick={onClick}
    >
      <Plus aria-hidden />
      {label}
    </Button>
  );
  return reports.length > 1 ? choice(button()) : button(() => onAdd(free[0]?.id ?? null));
}

/** One widget of an answer. It is drawn again only when it changes, not with each word of a reply that streams. */
const AnswerCard = memo(function AnswerCard({ widget, query }: { widget: WidgetModel; query: string }) {
  return (
    <div style={{ blockSize: heightOf(widget) }}>
      <WidgetShell widget={widget} selected={false} tone={cardToneFor(widget.content.kind)}>
        <WidgetBody widget={widget} query={query} />
      </WidgetShell>
    </div>
  );
});

/** The data of a chat answer as widgets, drawn as they will be in the report. */
export function AnswerWidgets({
  chatId,
  messageId,
  widgets,
  fields,
  added = {},
  compact,
}: {
  chatId: string;
  messageId: string;
  widgets: WidgetModel[];
  fields: RequestFields;
  added?: Added;
  compact: boolean;
}) {
  const reports = useReportList();
  // What was added last: one widget, by its id, or the whole answer.
  const [justAdded, setJustAdded] = useState<string | null>(null);
  // Once a report has the whole answer, that is said once, under it, and not again under each widget (owner
  // request 2026-12-22).
  const whole = widgets.length > 1 && reports.some((report) => placesIn(report, widgets, added).length === widgets.length);

  /** The pop-up that says what was added, and where, with a way to it. */
  function tell(count: number, title: string, reportId: string, widgetId: string | null) {
    useToastStore.getState().show({
      text: r.announceAdded(messages.layout.widgets(count), title),
      action: { label: r.view, onSelect: () => void showReport(reportId, widgetId, compact) },
    });
  }

  // `reportId` null: a new report, made from the request behind this answer.
  function add(chosen: WidgetModel[], reportId: string | null) {
    setJustAdded(chosen.length === 1 ? chosen[0].id : "all");
    // Chat and canvas live: the API copies the widgets into the report (H10) and the canvas shows it.
    if (CHAT_LIVE && CANVAS_LIVE) return void addLive(chosen, reportId);
    if (reportId === null) startEmptyReport(fields);
    const target = reportId ?? useRequestStore.getState().reportId;
    const there = new Set(reports.find((report) => report.id === target)?.widgetIds);
    const missing = chosen.filter(
      (widget) => !(added[widget.id] ?? []).some((place) => place.reportId === target && there.has(place.widgetId))
    );
    const ids = addToReport(target, missing);
    useChatStore.getState().markAdded(
      chatId,
      messageId,
      target,
      Object.fromEntries(missing.map((widget, index) => [widget.id, ids[index]]))
    );
    const title = reports.find((report) => report.id === target)?.title ?? fields.request;
    tell(missing.length, title, target, ids[0] ?? null);
  }

  async function addLive(chosen: WidgetModel[], reportId: string | null) {
    // A finalised report takes no more widgets, so they go into a new one.
    const canvas = useLive.getState().report;
    const target = canvas?.id === reportId && canvas?.status === "finalised" ? null : reportId;
    const done = await useChatStore.getState().addLive(chatId, messageId, chosen.map((widget) => widget.id), target);
    if (!done) return;
    const here = done.reportId;
    useChatStore.getState().markAdded(chatId, messageId, here, done.ids);
    const title = useLive.getState().report?.title ?? fields.request;
    tell(chosen.length, title, here, done.ids[chosen[0].id] ?? null);
  }

  return (
    <div className="@container mt-2 flex flex-col gap-3">
      <ul aria-label={m.answer.listLabel} className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
        {widgets.map((widget) => {
          const { kind } = widget.content;
          return (
            <li
              key={widget.id}
              data-answer-widget={kind}
              className={`flex min-w-0 flex-col gap-2 ${kind === "map" || kind === "live-map" || kind === "live-combined" ? "@2xl:col-span-2" : "@2xl:odd:last:col-span-2"}`}
            >
              <AnswerCard widget={widget} query={fields.request} />
              {whole ? null : (
                <AddToReport
                  widgets={[widget]}
                  label={r.add}
                  name={widget.title}
                  added={added}
                  compact={compact}
                  focused={justAdded === widget.id}
                  onAdd={(reportId) => add([widget], reportId)}
                />
              )}
            </li>
          );
        })}
      </ul>
      {widgets.length > 1 ? (
        <div className="border-t border-border pt-3">
          <AddToReport
            widgets={widgets}
            label={r.addAll}
            name={messages.layout.widgets(widgets.length)}
            added={added}
            compact={compact}
            focused={whole && justAdded !== null}
            onAdd={(reportId) => add(widgets, reportId)}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Under a reply about the report itself: View report, or the way to the workspace. In the workspace
 *  the report is already beside the chat. */
export function ReportActions({ compact, edit }: { compact: boolean; edit: boolean }) {
  const openWorkspace = useOpenWorkspace();
  if (compact) return null;
  return (
    <div className="flex">
      <Button
        type="button"
        size="sm"
        className={`rounded-full font-bold ${FOCUS}`}
        onClick={edit ? openWorkspace : () => useChatStore.getState().setReportOpen(true)}
      >
        {edit ? <Pencil aria-hidden /> : null}
        {edit ? r.edit : r.view}
      </Button>
    </div>
  );
}
