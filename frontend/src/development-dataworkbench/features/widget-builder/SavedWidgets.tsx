import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { kindsOf, structureProblem } from "@/development-dataworkbench/domain/widget-structure";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useSavedWidgets, type SavedWidget } from "@/development-dataworkbench/state/saved-widgets-store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { StructurePreview } from "./StructurePreview";
import { WidgetBuilder, type WidgetDraft } from "./WidgetBuilder";
import { elementNames, structureName } from "./names";

const b = messages.widgetBuilder;
const blank = (): WidgetDraft => ({ title: "", elements: [] });

// The Widgets panel of the left sidebar: the widgets the person built and saved, and a way to build one.
// Only the API makes a widget of several elements, so without it there is nothing to build.
export function SavedWidgets({ onAdd, locked }: { onAdd: (widget: SavedWidget) => void; locked: boolean }) {
  const { saved, save, remove } = useSavedWidgets();
  const [draft, setDraft] = useState<WidgetDraft | null>(null);
  return (
    <div className="p-3">
      <p className="mb-2 px-1 text-[11px] font-bold tracking-[0.12em] text-primary uppercase">{messages.chat.widgets}</p>
      <p className="mb-2 px-1 text-xs text-ink-muted">
        {!LIVE ? b.needsApi : saved.length === 0 ? b.savedNone : locked ? messages.editorShell.addWidgetLocked : b.savedHint}
      </p>
      <ul aria-label={messages.chat.widgets} className="flex flex-col gap-2">
        {LIVE
          ? saved.map((widget) => (
              // Each saved widget says plainly what can be done with it (owner request 2026-12-20): add it
              // to the page, or delete it.
              <li key={widget.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-2">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-16 shrink-0">
                    <StructurePreview elements={widget.elements} className="gap-1 p-1.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold break-words text-ink">{structureName(widget)}</span>
                    {widget.title.trim() ? <span className="block text-xs text-ink-muted">{elementNames(widget.elements)}</span> : null}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={b.addSavedLabel(structureName(widget))}
                    aria-disabled={locked}
                    onClick={locked ? undefined : () => onAdd(widget)}
                    className={`flex-1 ${locked ? "cursor-not-allowed opacity-50" : ""}`}
                  >
                    <Plus aria-hidden />
                    {b.addSaved}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={b.deleteSaved(structureName(widget))}
                    onClick={() => remove(widget.id)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              </li>
            ))
          : null}
      </ul>
      {LIVE ? (
        <Button type="button" variant="outline" className="mt-3 w-full" onClick={() => setDraft(blank())}>
          <Plus aria-hidden />
          {b.create}
        </Button>
      ) : null}
      <Dialog open={draft !== null} onOpenChange={(open) => (open ? undefined : setDraft(null))}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{b.create}</DialogTitle>
            <DialogDescription>{b.createHint}</DialogDescription>
          </DialogHeader>
          {draft ? <WidgetBuilder value={draft} onChange={setDraft} /> : null}
          <DialogFooter>
            <Button
              type="button"
              disabled={draft === null || structureProblem(kindsOf(draft)) !== null}
              onClick={() => {
                if (!draft) return;
                save({ title: draft.title, elements: kindsOf(draft) });
                setDraft(null);
              }}
            >
              {b.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
