import { ArrowRight, Check, Pencil, Plus, X } from "lucide-react";
import { useRouter } from "next/router";
import { memo, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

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
const heightOf = (widget: WidgetModel) => (widget.content.type === "live-combined" ? widgetHeight(widget) : (HEIGHTS[widget.content.type] ?? HEIGHT));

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

/** A button that adds widgets to a report. With several reports it asks which one. */
function AddButton({
  widgets,
  label,
  name,
  icon = false,
  variant = "outline",
  added,
  focused,
  onAdd,
}: {
  widgets: WidgetModel[];
  label: string;
  /** What is added, for the button's accessible name. */
  name?: string;
  icon?: boolean;
  variant?: "default" | "outline" | "ghost";
  added: Added;
  /** The focus goes elsewhere once the widgets are added, not back to this button. */
  focused: boolean;
  onAdd: (reportId: string | null) => void;
}) {
  const reports = useReportList();
  const holding = reports.filter((report) => placesIn(report, widgets, added).length === widgets.length);
  // A finalised report takes no more widgets, so it is not offered; with no other report, a new one is made.
  const closed = useLive((state) => state.report?.status === "finalised");
  const free = reports.filter((report) => !holding.includes(report) && !(closed && report.open));
  const none = widgets.length === 0;
  // The only report has them already: a second one is made only when the person says so.
  const ask = !none && (reports.length > 1 || holding.length > 0);

  const button = (
    <Button
      type="button"
      size="sm"
      variant={variant}
      aria-label={name}
      disabled={none}
      className={`rounded-button font-semibold ${variant === "outline" ? "bg-card" : ""} ${FOCUS}`}
      onClick={ask ? undefined : () => onAdd(free[0]?.id ?? null)}
    >
      {icon ? <Plus aria-hidden /> : null}
      {label}
    </Button>
  );
  if (!ask) return button;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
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
}

/** Lies over a widget while widgets are selected, so a press anywhere on it selects it, as in a photo library. */
function SelectCover({ title, on, onToggle }: { title: string; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={title}
      data-select-widget
      onClick={onToggle}
      className={`absolute inset-0 z-10 cursor-pointer rounded-button transition-colors ${on ? "bg-primary/8 ring-3 ring-primary" : "ring-1 ring-line hover:bg-primary/4 hover:ring-2 hover:ring-primary/50"} ${FOCUS}`}
    >
      <span
        className={`absolute end-3 top-3 grid size-7 place-items-center rounded-full border-2 shadow-sm transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "border-ink-muted bg-card"}`}
      >
        {on ? <Check aria-hidden className="size-4" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

/** One widget of an answer. It is drawn again only when it changes, not with each word of a reply that streams. */
const AnswerCard = memo(function AnswerCard({ widget, query }: { widget: WidgetModel; query: string }) {
  return (
    <div style={{ blockSize: heightOf(widget) }}>
      <WidgetShell widget={widget} selected={false} tone={cardToneFor(widget.content.type)}>
        <WidgetBody widget={widget} query={query} />
      </WidgetShell>
    </div>
  );
});

/** The data of a chat answer as widgets, drawn as they will be in the report. Under them are two buttons (owner
 *  request 2026-12-24): Add to report, which lets the person select widgets first, and Add all. */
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
  // The ids of the selected widgets; null when nothing is being selected.
  const [selected, setSelected] = useState<string[] | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const viewButton = useRef<HTMLButtonElement>(null);
  const selecting = selected !== null;
  const chosen = widgets.filter((widget) => selected?.includes(widget.id));

  // The report that has the most of this answer; of equals, the open one.
  const holding = reports
    .map((report) => ({ report, places: placesIn(report, widgets, added) }))
    .filter(({ places }) => places.length > 0)
    .sort((a, b) => b.places.length - a.places.length || Number(b.report.open) - Number(a.report.open))[0];
  const whole = holding?.places.length === widgets.length;

  // The buttons change places, so the focus moves to the one that takes over.
  useEffect(() => {
    if (justAdded && holding && !selecting) viewButton.current?.focus({ preventScroll: true });
  }, [justAdded, holding?.report.id, holding?.places.length, selecting]); // eslint-disable-line react-hooks/exhaustive-deps

  function select() {
    flushSync(() => setSelected([]));
    root.current?.querySelector<HTMLElement>("[data-select-widget]")?.focus({ preventScroll: true });
  }

  function cancel() {
    flushSync(() => setSelected(null));
    addButton.current?.focus({ preventScroll: true });
  }

  /** The pop-up that says what was added, and where, with a way to it. */
  function tell(count: number, title: string, reportId: string, widgetId: string | null) {
    useToastStore.getState().show({
      text: r.announceAdded(messages.layout.widgets(count), title),
      action: { label: r.view, onSelect: () => void showReport(reportId, widgetId, compact) },
    });
  }

  /** Those a report does not have yet, so that none is added to it twice. */
  function notIn(reportId: string | null, chosen: WidgetModel[]) {
    const report = reports.find((one) => one.id === reportId);
    return report ? chosen.filter((widget) => placesIn(report, [widget], added).length === 0) : chosen;
  }

  // `reportId` null: a new report, made from the request behind this answer.
  function add(chosen: WidgetModel[], reportId: string | null) {
    setJustAdded(true);
    setSelected(null);
    // Chat and canvas live: the API copies the widgets into the report (H10) and the canvas shows it.
    if (CHAT_LIVE && CANVAS_LIVE) return void addLive(chosen, reportId);
    if (reportId === null) startEmptyReport(fields);
    const target = reportId ?? useRequestStore.getState().reportId;
    const missing = notIn(target, chosen);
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
    const missing = notIn(target, chosen);
    const onCanvas = canvas !== null && canvas.id === target;
    const done = await useChatStore.getState().addLive(chatId, messageId, missing.map((widget) => widget.id), target);
    if (!done) return;
    const here = done.reportId;
    useChatStore.getState().markAdded(chatId, messageId, here, done.ids);
    const title = useLive.getState().report?.title ?? fields.request;
    const first = done.ids[missing[0].id] ?? null;
    // In the workspace the canvas goes to what was added, in one move. A new report is shown whole.
    if (compact && onCanvas && first) useViewStore.getState().requestReveal(first);
    tell(missing.length, title, here, first);
  }

  const everything = chosen.length === widgets.length;
  return (
    <div
      ref={root}
      className="@container mt-2 flex flex-col gap-3"
      onKeyDown={(event) => {
        if (selecting && event.key === "Escape" && !event.defaultPrevented) cancel();
      }}
    >
      <ul aria-label={m.answer.listLabel} className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
        {widgets.map((widget) => {
          const { type: kind } = widget.content;
          return (
            <li
              key={widget.id}
              data-answer-widget={kind}
              className={`relative min-w-0 ${kind === "map" || kind === "live-map" || kind === "live-combined" ? "@2xl:col-span-2" : "@2xl:odd:last:col-span-2"}`}
            >
              <div inert={selecting}><AnswerCard widget={widget} query={fields.request} /></div>
              {selecting ? (
                <SelectCover
                  title={widget.title}
                  on={selected.includes(widget.id)}
                  onToggle={() => setSelected(selected.includes(widget.id) ? selected.filter((id) => id !== widget.id) : [...selected, widget.id])}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      {selecting ? (
        // Stays in sight while the person goes through the widgets.
        <div
          role="group"
          aria-label={r.selectLabel}
          className="sticky bottom-0 z-20 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-line bg-card p-2 shadow-md"
        >
          <Button type="button" size="icon-sm" variant="ghost" aria-label={r.cancel} title={r.cancel} className={`rounded-button ${FOCUS}`} onClick={cancel}>
            <X aria-hidden />
          </Button>
          <p role="status" className="me-auto text-sm font-semibold text-ink-heading">{chosen.length ? r.selected(chosen.length) : r.selectHint}</p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={`rounded-button ${FOCUS}`}
            onClick={() => setSelected(everything ? [] : widgets.map((widget) => widget.id))}
          >
            {everything ? r.deselectAll : r.selectAll}
          </Button>
          <AddButton widgets={chosen} label={r.add} variant="default" added={added} focused={justAdded} onAdd={(reportId) => add(chosen, reportId)} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {holding ? (
            <>
              <span className="min-w-0 truncate text-sm text-ink-muted">
                {whole ? r.added(holding.report.title) : r.addedSome(holding.places.length, widgets.length, holding.report.title)}
              </span>
              <Button
                ref={viewButton}
                type="button"
                size="sm"
                className={`rounded-button font-bold ${FOCUS}`}
                onClick={() => void showReport(holding.report.id, holding.places[0].widgetId, compact)}
              >
                {r.view}
                <ArrowRight aria-hidden className="rtl:rotate-180" />
              </Button>
            </>
          ) : null}
          {whole ? (
            <AddButton widgets={widgets} label={r.addAnother} variant="ghost" added={added} focused={justAdded} onAdd={(reportId) => add(widgets, reportId)} />
          ) : widgets.length === 1 ? (
            // One widget: there is nothing to select.
            <AddButton widgets={widgets} label={r.add} icon added={added} focused={justAdded} onAdd={(reportId) => add(widgets, reportId)} />
          ) : (
            <>
              <Button ref={addButton} type="button" size="sm" variant="outline" className={`rounded-button bg-card font-semibold ${FOCUS}`} onClick={select}>
                <Plus aria-hidden />
                {r.add}
              </Button>
              <AddButton
                widgets={widgets}
                label={r.addAll}
                name={r.addAllLabel(messages.layout.widgets(widgets.length))}
                added={added}
                focused={justAdded}
                onAdd={(reportId) => add(widgets, reportId)}
              />
            </>
          )}
        </div>
      )}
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
        className={`rounded-button font-bold ${FOCUS}`}
        onClick={edit ? openWorkspace : () => useChatStore.getState().setReportOpen(true)}
      >
        {edit ? <Pencil aria-hidden /> : null}
        {edit ? r.edit : r.view}
      </Button>
    </div>
  );
}
