import { ArrowDown, ArrowUp, Calculator, Eye, EyeOff, FileSearch, Maximize2, PenLine, Sparkles, Trash2, type LucideIcon, SlidersHorizontal } from "lucide-react";
import { cn } from "cn";

import { WIDGET_SIZES, type WidgetModel } from "@/development-dataworkbench/domain/widget";
import type { WidgetActions } from "@/development-dataworkbench/features/widget-shell/WidgetShell";
import { valueGroups } from "@/development-dataworkbench/domain/statistics";
import { useCalculations } from "@/development-dataworkbench/state/statistics-store";
import { AddElement } from "@/development-dataworkbench/live/ElementDrop";
import { ElementTools } from "@/development-dataworkbench/live/LiveWidget";
import { messages } from "@/development-dataworkbench/platform/messages";

import { PopoverClose } from "@/components/ui/popover";

const a = messages.widget.actions;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

function Action({ icon: Icon, label, onSelect, disabled, danger }: { icon: LucideIcon; label: string; onSelect: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <li>
      <PopoverClose asChild>
        <button
          type="button"
          disabled={disabled}
          onClick={onSelect}
          className={cn(
            "flex w-full items-center gap-2 rounded-button px-2 py-1.5 text-start text-sm hover:bg-accent disabled:pointer-events-none disabled:opacity-50 pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0",
            danger && "text-error",
            FOCUS
          )}
        >
          <Icon aria-hidden />
          {label}
        </button>
      </PopoverClose>
    </li>
  );
}

// The menu of a single element (owner request 2026-12-20): all that a card's header and the bar over the
// canvas hold for a widget. A text is formatted in the bar over the canvas, which shows while it is selected
// (owner request 2026-12-23). First what changes its look, then what is done with it.
export function ElementMenu({
  widget,
  actions,
  ready,
  move,
  onEditText,
  onOpenEvidence,
  onRemove,
  onProperties,
}: {
  widget: WidgetModel;
  actions: WidgetActions;
  /** It has its data. */
  ready: boolean;
  move: { earlier: () => void; later: () => void; atStart: boolean; atEnd: boolean };
  /** The keyboard way to what a click on the text does. */
  onEditText?: () => void;
  onOpenEvidence?: () => void;
  onRemove: () => void;
  /** Opens the rest of what can be set, such as the style of a chart. */
  onProperties: () => void;
}) {
  return (
    <>
      {ready ? <ElementTools widget={widget} charts={false} /> : null}
      {ready ? <AddElement widget={widget} /> : null}
      {/* The visual is changed in Properties only (owner request 2026-12-20). */}
      <div role="group" aria-label={messages.properties.fieldSize} className="grid grid-cols-3 gap-1">
        {WIDGET_SIZES.map((size) => {
          const on = widget.width === undefined && widget.size === size;
          return (
            <button
              key={size}
              type="button"
              aria-pressed={on}
              onClick={() => actions.onResize(size)}
              className={cn(
                "rounded-sm border border-border px-2 py-1 text-xs font-semibold pointer-coarse:min-h-11",
                on ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
                FOCUS
              )}
            >
              {messages.properties.sizes[size]}
            </button>
          );
        })}
      </div>
      <ul className="-mx-1 grid border-t border-line pt-2">
        {onEditText ? <Action icon={PenLine} label={messages.element.editText} onSelect={onEditText} /> : null}
        <Action icon={SlidersHorizontal} label={messages.properties.title} onSelect={onProperties} />
        {ready && valueGroups(widget.content).length > 0 ? (
          <Action
            icon={Calculator}
            label={messages.statistics.calculate}
            onSelect={() => {
              useCalculations.getState().ask(widget.id);
              onProperties();
            }}
          />
        ) : null}
        <Action icon={Maximize2} label={a.expand} onSelect={actions.onExpand} />
        <Action icon={Sparkles} label={actions.hasPendingProposal ? a.reviewProposal : actions.refineNot ? a.refineNot(actions.refineNot) : a.refine} disabled={!ready || actions.refineNot !== undefined} onSelect={actions.onRefine} />
        {onOpenEvidence ? <Action icon={FileSearch} label={a.evidence} onSelect={onOpenEvidence} /> : null}
        <Action icon={ArrowUp} label={messages.element.earlier} disabled={move.atStart} onSelect={move.earlier} />
        <Action icon={ArrowDown} label={messages.element.later} disabled={move.atEnd} onSelect={move.later} />
        <Action icon={widget.hidden ? Eye : EyeOff} label={widget.hidden ? a.show : a.hide} onSelect={actions.onToggleHidden} />
        <Action icon={Trash2} label={a.remove} danger onSelect={onRemove} />
      </ul>
    </>
  );
}
