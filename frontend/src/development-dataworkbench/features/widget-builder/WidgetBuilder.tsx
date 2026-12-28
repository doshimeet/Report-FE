import { useId } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";

import {
  ELEMENT_KINDS,
  MAX_ELEMENTS,
  kindsOf,
  structureProblem,
  type ElementKind,
  type WidgetPart,
  type WidgetStructure,
} from "@/development-dataworkbench/domain/widget-structure";
import { messages } from "@/development-dataworkbench/platform/messages";
import { getWidgetDefinition } from "@/development-dataworkbench/registries/widget-registry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

import { StructurePreview } from "./StructurePreview";

const b = messages.widgetBuilder;
const ICON = "pointer-coarse:size-11";

/** The structure of a widget while it is configured. */
export type WidgetDraft = Omit<WidgetStructure, "id">;

// Presentational (R-27). The structure of one widget: its title and its elements, beside a preview
// (owner request 2026-12-20). Each element can be shown as another kind, and shows one of the report's
// indicators where there is one to choose (owner request 2026-12-22). The guided report has its own,
// WidgetComposer. Everything works with buttons, so nothing depends on dragging (R-21).
export function WidgetBuilder({
  value,
  onChange,
  indicators = [],
}: {
  value: WidgetDraft;
  onChange: (next: WidgetDraft) => void;
  /** The indicators of the open report. Empty: the widget is only saved, and names none. */
  indicators?: readonly string[];
}) {
  const id = useId();
  const { elements } = value;
  const full = elements.length >= MAX_ELEMENTS;
  const problem = structureProblem(kindsOf(value));
  const setElements = (next: WidgetPart[]) => onChange({ ...value, elements: next });
  const setPart = (at: number, part: WidgetPart) => setElements(elements.map((one, index) => (index === at ? part : one)));
  const indicatorFor = (kind: ElementKind) =>
    kind === "image" ? null : (elements.findLast((part) => part.indicator !== null)?.indicator ?? indicators[0] ?? null);
  const swap = (at: number, to: number) => {
    const next = [...elements];
    [next[at], next[to]] = [next[to], next[at]];
    setElements(next);
  };
  return (
    <div className="grid items-start gap-5 sm:grid-cols-[minmax(0,1fr)_14rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-title`}>{b.title}</Label>
          <Input
            id={`${id}-title`}
            value={value.title}
            maxLength={200}
            placeholder={b.titlePlaceholder}
            onChange={(event) => onChange({ ...value, title: event.target.value })}
            className="pointer-coarse:h-11"
          />
        </div>
        <div className="grid gap-1.5">
          <p id={`${id}-elements`} className="text-sm font-medium">
            {b.elements}
          </p>
          {elements.length > 0 ? (
            <ol aria-labelledby={`${id}-elements`} className="flex flex-col gap-1.5">
              {elements.map((part, at) => {
                const { label, icon: Icon } = getWidgetDefinition(part.type);
                return (
                  <li key={at} className="flex items-start gap-2 rounded-[6px] border border-line bg-card py-1.5 ps-3 pe-1">
                    <Icon aria-hidden className="mt-2 size-4 shrink-0 text-ink-muted" />
                    <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                      <NativeSelect
                        size="sm"
                        aria-label={b.composer.showAs(at + 1)}
                        className="min-w-0 flex-1 basis-32"
                        value={part.type}
                        onChange={(event) => {
                          const kind = event.target.value as ElementKind;
                          setPart(at, { type: kind, indicator: kind === "image" ? null : (part.indicator ?? indicatorFor(kind)) });
                        }}
                      >
                        {ELEMENT_KINDS.map((kind) => (
                          <NativeSelectOption key={kind} value={kind}>
                            {messages.kinds[kind].label}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                      {indicators.length > 0 && part.type !== "image" ? (
                        <NativeSelect
                          size="sm"
                          aria-label={b.composer.indicatorOf(at + 1)}
                          className="min-w-0 flex-1 basis-40"
                          value={part.indicator ?? indicators[0]}
                          onChange={(event) => setPart(at, { ...part, indicator: event.target.value })}
                        >
                          {indicators.map((name) => (
                            <NativeSelectOption key={name} value={name}>
                              {name}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      ) : null}
                    </div>
                    <span className="flex shrink-0">
                      <Button type="button" variant="ghost" size="icon-sm" className={ICON} disabled={at === 0} aria-label={b.up(label, at + 1)} onClick={() => swap(at, at - 1)}>
                        <ArrowUp aria-hidden />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" className={ICON} disabled={at === elements.length - 1} aria-label={b.down(label, at + 1)} onClick={() => swap(at, at + 1)}>
                        <ArrowDown aria-hidden />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" className={ICON} aria-label={b.remove(label, at + 1)} onClick={() => setElements(elements.filter((_, index) => index !== at))}>
                        <X aria-hidden />
                      </Button>
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : null}
          {problem ? <p className="text-sm text-ink-muted">{b.problems[problem]}</p> : null}
        </div>
        <div className="grid gap-1.5">
          <p id={`${id}-add`} className="text-sm font-medium">
            {full ? b.full(MAX_ELEMENTS) : b.addElement}
          </p>
          <ul aria-labelledby={`${id}-add`} className="flex flex-wrap gap-1.5">
            {ELEMENT_KINDS.map((kind) => (
              <li key={kind}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={full}
                  aria-label={messages.palette.addLabel(messages.kinds[kind].label)}
                  onClick={() => setElements([...elements, { type: kind, indicator: indicatorFor(kind) }])}
                  className="pointer-coarse:min-h-11"
                >
                  <Plus aria-hidden />
                  {messages.kinds[kind].label}
                </Button>
              </li>
            ))}
          </ul>
        </div>
        <p role="status" className="sr-only">
          {b.holds(elements.length)}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium">{b.preview}</p>
        <div className="flex flex-col items-center gap-2 rounded-sm bg-tint px-4 py-5">
          <StructurePreview elements={kindsOf(value)} className="max-w-40" />
          <p className="text-center text-xs leading-5 break-words text-ink-muted">{value.title.trim() || b.untitled}</p>
        </div>
      </div>
    </div>
  );
}
