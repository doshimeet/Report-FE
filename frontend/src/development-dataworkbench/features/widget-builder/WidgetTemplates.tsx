import { useState } from "react";
import { Plus } from "lucide-react";

import { WIDGET_TEMPLATES, type WidgetTemplateId } from "@/development-dataworkbench/domain/widget-templates";
import { kindsOf, structureProblem } from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useSavedWidgets } from "@/development-dataworkbench/state/saved-widgets-store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { StructurePreview } from "./StructurePreview";
import { WidgetBuilder, type WidgetDraft } from "./WidgetBuilder";
import { elementNames } from "./names";

const t = messages.widgetTemplates;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// The Templates panel with the API on (owner request 2026-12-22): each template is one widget, set up in
// a dialog before it goes into the report. Its title, its elements, what each is shown as and which
// indicator it shows are all the person's choice there. The page templates stay with the sample mode.
export function WidgetTemplates({
  indicators,
  hasReport,
  locked,
  onAdd,
  onBlankPage,
}: {
  /** The indicators of the open report. */
  indicators: readonly string[];
  /** A draft is open, so there is a report to add a widget to. */
  hasReport: boolean;
  locked: boolean;
  onAdd: (widget: WidgetDraft) => void;
  onBlankPage: () => void;
}) {
  const save = useSavedWidgets((state) => state.save);
  const [chosen, setChosen] = useState<WidgetTemplateId | null>(null);
  const [draft, setDraft] = useState<WidgetDraft>({ title: "", elements: [] });
  const [note, setNote] = useState("");
  const canAdd = hasReport && indicators.length > 0 && !locked;
  const why = !hasReport || indicators.length === 0 ? t.needsReport : locked ? messages.editorShell.addWidgetLocked : null;
  const complete = structureProblem(kindsOf(draft)) === null;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="text-xs text-ink-muted">{why ?? t.hint}</p>
      <ul aria-label={t.title} className="grid grid-cols-2 gap-2">
        {WIDGET_TEMPLATES.map(({ id, elements }) => (
          <li key={id} className="min-w-0">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                setChosen(id);
                setDraft({ title: "", elements: elements.map((kind) => ({ type: kind, indicator: indicators[0] ?? null })) });
              }}
              className={`flex h-full w-full cursor-pointer flex-col gap-2 rounded-sm border border-line bg-card p-2 text-start hover:border-chosen hover:bg-tint ${FOCUS}`}
            >
              <span className="flex min-h-24 w-full items-center justify-center rounded-md bg-tint p-2">
                <StructurePreview elements={elements} className="max-w-24 gap-1 p-1.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-ink-heading">{t.names[id]}</span>
                <span className="block text-xs text-ink-muted">{elementNames(elements)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" className="w-full" title={messages.pageTemplate.blankPageHint} onClick={onBlankPage}>
        <Plus aria-hidden />
        {messages.pageTemplate.blankPage}
      </Button>
      <p role="status" className="sr-only">
        {note}
      </p>
      <Dialog open={chosen !== null} onOpenChange={(open) => (open ? undefined : setChosen(null))}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{chosen ? t.names[chosen] : ""}</DialogTitle>
            <DialogDescription>{why ?? t.configure}</DialogDescription>
          </DialogHeader>
          <WidgetBuilder value={draft} onChange={setDraft} indicators={indicators} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={!complete}
              onClick={() => {
                save({ title: draft.title, elements: kindsOf(draft) });
                setNote(t.saved);
                setChosen(null);
              }}
            >
              {messages.widgetBuilder.save}
            </Button>
            <Button
              type="button"
              disabled={!complete || !canAdd}
              onClick={() => {
                onAdd(draft);
                setChosen(null);
              }}
            >
              {t.add}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
