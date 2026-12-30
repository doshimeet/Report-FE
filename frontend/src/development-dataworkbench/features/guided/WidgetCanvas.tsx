import { useId } from "react";
import { ArrowDown, ArrowUp, Bookmark, ChevronDown, Plus, Trash2 } from "lucide-react";

import { DATA_GROUPS, DATA_GROUP_IDS, type IndicatorData } from "@/development-dataworkbench/domain/data-shape";
import {
  MAX_ELEMENTS,
  indicatorsOf,
  kindsOf,
  structureProblem,
  type ElementKind,
  type WidgetPart,
  type WidgetStructure,
} from "@/development-dataworkbench/domain/widget-structure";
import { partName } from "@/development-dataworkbench/features/widget-builder/names";
import { ElementView } from "@/development-dataworkbench/features/widget-builder/ElementView";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

import { ActionMenu, type MenuAction } from "./ActionMenu";

const b = messages.widgetBuilder;
const c = b.composer;
/** A quiet list: words with a small arrow, and a frame only under the pointer or the focus. */
const SMALL =
  "min-w-0 max-w-full [&>select]:h-7 [&>select]:cursor-pointer [&>select]:rounded-button [&>select]:border-transparent [&>select]:ps-1.5 [&>select]:pe-6 [&>select]:text-[0.8125rem] [&>select]:font-medium [&>select]:text-ink-muted [&>select]:shadow-none hover:[&>select]:border-line hover:[&>select]:text-ink [&>svg]:right-1.5 [&>svg]:size-3.5 pointer-coarse:[&>select]:h-11";

/** The kinds that show the same thing in another way, so one can be changed for the other in place. */
const swaps = (kind: ElementKind): readonly ElementKind[] =>
  kind === "stat" || kind === "stats" ? ["stat", "stats"] : (DATA_GROUPS.series as readonly ElementKind[]).includes(kind) ? DATA_GROUPS.series : [];

// Presentational (R-27). The widget that is being made, drawn as the card it will be in the report: its
// title is typed in place, and each element is in its real form, with its values once its indicator has
// them (owner request 2026-12-21). Over each element is what it shows, and one menu holds the
// rest. A change counts at once. Buttons and lists only, so nothing depends on dragging (R-21).
export function WidgetCanvas({
  widget,
  name,
  triggerId,
  onChange,
  onClose,
  actions,
  data,
  indicators,
  allowed,
  onAdd,
  canAdd,
  onSave,
  problem: shownProblem = null,
}: {
  widget: WidgetStructure;
  /** "Widget 2". */
  name: string;
  triggerId: string;
  onChange: (next: WidgetStructure) => void;
  onClose: () => void;
  /** What can be done with the widget as one of the report's. */
  actions: readonly MenuAction[];
  data: readonly IndicatorData[];
  indicators: readonly string[];
  /** Whether the values of an indicator can be shown this way. */
  allowed: (kind: ElementKind, indicator: string) => boolean;
  onAdd: (kind: ElementKind) => void;
  /** Whether some indicator can be shown this way. */
  canAdd: (kind: ElementKind) => boolean;
  onSave: () => void;
  /** Set once Continue was pressed: what is wrong is then said in red. */
  problem?: ReturnType<typeof structureProblem>;
}) {
  const id = useId();
  const { elements } = widget;
  const setElements = (next: WidgetPart[]) => onChange({ ...widget, elements: next });
  const setPart = (at: number, part: WidgetPart) => setElements(elements.map((one, index) => (index === at ? part : one)));
  const swap = (at: number, to: number) => {
    const next = [...elements];
    [next[at], next[to]] = [next[to], next[at]];
    setElements(next);
  };
  const problem = structureProblem(kindsOf(widget));
  const addMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11">
          <Plus aria-hidden />
          {b.addElement}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {DATA_GROUP_IDS.map((group) => (
          <div key={group} role="group" aria-label={b.data.groups[group]}>
            <DropdownMenuLabel>{b.data.groups[group]}</DropdownMenuLabel>
            {DATA_GROUPS[group].map((kind) => {
              const { icon: Icon } = getWidgetDefinition(kind);
              return (
                <DropdownMenuItem key={kind} disabled={!canAdd(kind)} onSelect={() => onAdd(kind)}>
                  <Icon aria-hidden />
                  {messages.kinds[kind].label}
                </DropdownMenuItem>
              );
            })}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
      <div className="-mt-1 flex items-center gap-1">
        <input
          id={`${id}-title`}
          aria-label={c.titleOf(name)}
          value={widget.title}
          maxLength={200}
          placeholder={indicatorsOf(widget).join(", ") || b.untitled}
          onChange={(event) => onChange({ ...widget, title: event.target.value })}
          className="-ms-1.5 h-9 min-w-0 flex-1 rounded-[6px] border border-transparent bg-transparent px-1.5 text-lg font-semibold text-ink-heading outline-none placeholder:text-ink-heading hover:border-line focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-11"
        />
        <ActionMenu
          label={c.optionsOf(name)}
          actions={[{ label: b.saveForReuse, icon: Bookmark, onSelect: onSave, disabled: problem !== null }, ...actions]}
        />
        <Button id={triggerId} type="button" variant="ghost" size="icon-sm" className="text-ink-muted pointer-coarse:size-11" aria-expanded aria-label={c.close(name)} onClick={onClose}>
          <ChevronDown aria-hidden />
        </Button>
      </div>
      {elements.length === 0 ? (
        <div className="flex min-h-36 flex-col items-center justify-center gap-3 px-4 pb-4 text-center">
          <p className={shownProblem ? "text-sm font-semibold text-error" : "text-sm text-ink-muted"}>{c.blank}</p>
          {addMenu}
        </div>
      ) : (
        <>
          <ol aria-label={b.elements} className="flex flex-col gap-6">
            {elements.map((part, at) => {
              const kindName = partName(part);
              const others = swaps(part.type);
              return (
                <li key={at} className="flex min-w-0 flex-col gap-2">
                  <div className="flex min-h-8 min-w-0 items-center gap-2">
                    <div className="-ms-1.5 flex min-w-0 flex-1 flex-wrap items-center gap-x-1">
                      {others.length > 0 ? (
                        <NativeSelect
                          size="sm"
                          aria-label={c.showAs(at + 1)}
                          value={part.type}
                          onChange={(event) => setPart(at, { ...part, type: event.target.value as ElementKind })}
                          className={SMALL}
                        >
                          {others.map((kind) => (
                            <NativeSelectOption key={kind} value={kind} disabled={kind !== part.type && part.indicator !== null && !allowed(kind, part.indicator)}>
                              {messages.kinds[kind].label}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      ) : (
                        <span className="px-1.5 text-[0.8125rem] font-medium text-ink-muted">{kindName}</span>
                      )}
                      {part.type === "image" ? null : (
                        <NativeSelect
                          size="sm"
                          aria-label={c.indicatorOf(at + 1)}
                          value={part.indicator ?? ""}
                          onChange={(event) => setPart(at, { ...part, indicator: event.target.value })}
                          className={SMALL}
                        >
                          {part.indicator === null ? <NativeSelectOption value="">{c.pickIndicator}</NativeSelectOption> : null}
                          {indicators.map((one) => (
                            <NativeSelectOption key={one} value={one} disabled={one !== part.indicator && !allowed(part.type, one)}>
                              {one}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      )}
                    </div>
                    <ActionMenu
                      label={c.optionsOf(`${kindName}, ${at + 1}`)}
                      actions={[
                        ...(elements.length > 1
                          ? [
                              { label: c.moveUp, icon: ArrowUp, onSelect: () => swap(at, at - 1), disabled: at === 0 },
                              { label: c.moveDown, icon: ArrowDown, onSelect: () => swap(at, at + 1), disabled: at === elements.length - 1 },
                            ]
                          : []),
                        { label: c.remove, icon: Trash2, onSelect: () => setElements(elements.filter((_, index) => index !== at)), destructive: true },
                      ]}
                    />
                  </div>
                  <ElementView type={part.type} data={data.find((one) => one.indicator === part.indicator) ?? null} label={part.indicator ?? ""} />
                </li>
              );
            })}
          </ol>
          {problem ? <p className={shownProblem ? "text-sm font-semibold text-error" : "text-sm text-ink-muted"}>{b.problems[problem]}</p> : null}
          <div className="pt-1">{elements.length >= MAX_ELEMENTS ? <p className="text-xs leading-5 text-ink-muted">{b.full(MAX_ELEMENTS)}</p> : addMenu}</div>
        </>
      )}
      <p role="status" className="sr-only">
        {b.holds(elements.length)}
      </p>
    </div>
  );
}
