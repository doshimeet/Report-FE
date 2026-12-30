import { useId, useState, type CSSProperties, type ReactNode } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Italic,
  Minus,
  Plus,
  Trash2,
  Underline,
  type LucideIcon,
} from "lucide-react";

import {
  BLOCK_TYPES,
  FONT_FAMILIES,
  FONT_SIZES,
  TEXT_ALIGNS,
  TEXT_COLORS,
  createBlock,
  duplicateBlock,
  listItems,
  moveBlock,
  stepSize,
  withStyle,
  withType,
  type BlockStyle,
  type FontFamily,
  type TextAlign,
  type TextBlock,
  type TextColor,
} from "@/development-dataworkbench/domain/rich-text";
import type { WidgetModel, WidgetPatch } from "@/development-dataworkbench/domain/widget";
import { InlineText } from "@/development-dataworkbench/features/widget-shell/InlineText";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const t = messages.richText;

// Tokens only (R-34). The serif is the system serif (PROPOSED deviation, see domain/rich-text.ts).
const FAMILY_CLASS: Record<FontFamily, string> = {
  sans: "font-sans",
  serif: "font-serif",
  mono: "font-mono",
};
const COLOR_CLASS: Record<TextColor, string> = {
  ink: "text-ink",
  muted: "text-ink-muted",
  primary: "text-primary",
  navy: "text-navy dark:text-ink-heading",
};
const SWATCH_CLASS: Record<TextColor, string> = {
  ink: "bg-ink",
  muted: "bg-ink-muted",
  primary: "bg-primary",
  navy: "bg-navy",
};
const ALIGN_ICON: Record<TextAlign, LucideIcon> = {
  start: AlignLeft,
  center: AlignCenter,
  end: AlignRight,
  justify: AlignJustify,
};

function blockStyle(style: BlockStyle, heading: boolean): CSSProperties {
  return {
    fontSize: `${style.size}px`,
    lineHeight: heading ? 1.2 : 1.55,
    fontWeight: style.bold ? (heading ? 800 : 700) : 400,
    fontStyle: style.italic ? "italic" : "normal",
    textDecoration: style.underline ? "underline" : "none",
    textAlign: style.align,
    letterSpacing: heading ? "-0.015em" : undefined,
  };
}

function Block({ block }: { block: TextBlock }) {
  const heading = block.type === "heading1" || block.type === "heading2";
  const className = cn(
    FAMILY_CLASS[block.style.family],
    COLOR_CLASS[block.style.color],
    "break-words",
  );
  const style = blockStyle(block.style, heading);
  switch (block.type) {
    // The widget title is the h2, so the sections start one level below it.
    case "heading1":
      return (
        <h3 className={className} style={style}>
          {block.text}
        </h3>
      );
    case "heading2":
      return (
        <h4 className={className} style={style}>
          {block.text}
        </h4>
      );
    case "bullets":
    case "numbered": {
      const List = block.type === "bullets" ? "ul" : "ol";
      return (
        <List
          className={cn(
            className,
            "grid gap-1 ps-5",
            block.type === "bullets" ? "list-disc" : "list-decimal",
          )}
          style={style}
        >
          {listItems(block.text).map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </List>
      );
    }
    case "quote":
      return (
        <blockquote
          className={cn(
            className,
            "border-s-4 border-line ps-4 whitespace-pre-wrap",
          )}
          style={style}
        >
          {block.text}
        </blockquote>
      );
    default:
      return (
        <p className={cn(className, "whitespace-pre-wrap")} style={style}>
          {block.text}
        </p>
      );
  }
}

// The widget body: the sections in order. It scrolls inside the widget, without moving the canvas.
// In edit mode each section's text is typed straight into the card (owner request 2026-12-11);
// a list is typed one item per line. Section types and formatting stay in Properties.
export function RichTextWidgetBody({
  widget,
  editing = false,
  onChange,
  onDone,
  selectedBlockId = null,
  onSelectBlock,
}: {
  widget: WidgetModel;
  editing?: boolean;
  onChange?: (patch: WidgetPatch) => void;
  onDone?: () => void;
  selectedBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
}) {
  if (widget.content.type !== "richtext") return null;
  const { blocks } = widget.content;
  if (blocks.length === 0)
    return <p className="text-sm text-ink-muted">{t.empty}</p>;
  const typing = editing && onChange !== undefined;
  return (
    <div className="nodrag nowheel grid h-full content-start gap-3 overflow-auto pe-1">
      {blocks.map((block, index) => (
        // Each section is picked by a click (or by focus while typing) for the format bar; the picked
        // one has a dashed outline, not colour alone (R-20).
        <div
          key={block.id}
          data-block={block.id}
          onClick={onSelectBlock ? () => onSelectBlock(block.id) : undefined}
          onFocus={onSelectBlock ? () => onSelectBlock(block.id) : undefined}
          className={cn(
            "rounded-sm",
            onSelectBlock && "cursor-pointer",
            selectedBlockId === block.id &&
              "outline-2 outline-offset-2 outline-dashed outline-primary",
          )}
        >
          {typing ? (
            <EditableBlock
              key={block.id}
              block={block}
              label={t.sectionText(index + 1)}
              onDone={onDone}
              onCommit={(text) =>
                onChange?.({
                  content: {
                    type: "richtext",
                    blocks: blocks.map((b) =>
                      b.id === block.id ? { ...b, text } : b,
                    ),
                  },
                })
              }
            />
          ) : (
            <Block key={block.id} block={block} />
          )}
        </div>
      ))}
    </div>
  );
}

const EDIT_TAG: Record<
  TextBlock["type"],
  "h3" | "h4" | "p" | "blockquote" | "div"
> = {
  heading1: "h3",
  heading2: "h4",
  paragraph: "p",
  quote: "blockquote",
  bullets: "div",
  numbered: "div",
};

function EditableBlock({
  block,
  label,
  onCommit,
  onDone,
}: {
  block: TextBlock;
  label: string;
  onCommit: (text: string) => void;
  onDone?: () => void;
}) {
  const heading = block.type === "heading1" || block.type === "heading2";
  const list = block.type === "bullets" || block.type === "numbered";
  return (
    <InlineText
      as={EDIT_TAG[block.type]}
      value={block.text}
      editing
      multiline={!heading}
      label={label}
      placeholder={label}
      onCommit={onCommit}
      onDone={onDone}
      className={cn(
        FAMILY_CLASS[block.style.family],
        COLOR_CLASS[block.style.color],
        "break-words",
        list && "ps-5",
        block.type === "quote" && "border-s-4 border-line ps-4",
      )}
      style={blockStyle(block.style, heading)}
    />
  );
}

/** The sections a new rich text widget starts with. */
export function starterBlocks(): TextBlock[] {
  return t.starter.map((entry) => createBlock(entry.type, entry.text));
}

// ---- Section editor in the properties panel --------------------------------------------------

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function ToolButton({
  label,
  pressed,
  onClick,
  children,
  role,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
  role?: "radio";
}) {
  return (
    <button
      type="button"
      role={role}
      aria-label={label}
      title={label}
      aria-pressed={role ? undefined : pressed}
      aria-checked={role ? pressed : undefined}
      onClick={onClick}
      className={cn(
        "grid size-8 place-items-center rounded-button text-ink-muted transition-colors hover:bg-accent hover:text-ink",
        pressed && "bg-chosen text-white hover:bg-chosen hover:text-white",
        FOCUS,
      )}
    >
      {children}
    </button>
  );
}

function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      <select
        id={id}
        value={String(value)}
        onChange={(event) => {
          const picked = options.find(
            (o) => String(o.value) === event.target.value,
          );
          if (picked) onChange(picked.value);
        }}
        className={cn(
          "h-9 w-full min-w-0 rounded-button border border-input bg-card px-3 text-sm text-ink",
          FOCUS,
        )}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function RichTextEditor({
  widget,
  onChange,
}: {
  widget: WidgetModel;
  onChange: (patch: WidgetPatch) => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  if (widget.content.type !== "richtext") return null;
  const blocks = widget.content.blocks;
  const commit = (next: TextBlock[]) =>
    onChange({ content: { type: "richtext", blocks: next } });
  const activeIndex = Math.max(
    0,
    blocks.findIndex((b) => b.id === activeId),
  );
  const active = blocks[activeIndex];

  const update = (index: number, next: TextBlock) =>
    commit(blocks.map((b, i) => (i === index ? next : b)));
  const style = (patch: Partial<BlockStyle>) =>
    active && update(activeIndex, withStyle(active, patch));

  const add = () => {
    const block = createBlock("paragraph");
    const next = [...blocks];
    next.splice(blocks.length ? activeIndex + 1 : 0, 0, block);
    commit(next);
    setActiveId(block.id);
  };

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-sm font-medium">{t.editorTitle}</legend>
      <p className="-mt-1 text-xs text-muted-foreground">{t.editorHint}</p>

      {active ? (
        <div
          role="group"
          aria-label={t.formatting(activeIndex + 1)}
          className="grid gap-2.5 rounded-2xl border border-border bg-page p-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t.type}
              value={active.type}
              options={BLOCK_TYPES.map((type) => ({
                value: type,
                label: t.types[type],
              }))}
              onChange={(type) => update(activeIndex, withType(active, type))}
            />
            <Select
              label={t.font}
              value={active.style.family}
              options={FONT_FAMILIES.map((family) => ({
                value: family,
                label: t.families[family],
              }))}
              onChange={(family) => style({ family })}
            />
          </div>
          <div className="flex items-end gap-1.5">
            <div className="min-w-0 flex-1">
              <Select
                label={t.size}
                value={active.style.size}
                options={FONT_SIZES.map((size) => ({
                  value: size,
                  label: t.sizeValue(size),
                }))}
                onChange={(size) => style({ size })}
              />
            </div>
            <ToolButton
              label={t.sizeDown}
              onClick={() => style({ size: stepSize(active.style.size, -1) })}
            >
              <Minus aria-hidden className="size-4" />
            </ToolButton>
            <ToolButton
              label={t.sizeUp}
              onClick={() => style({ size: stepSize(active.style.size, 1) })}
            >
              <Plus aria-hidden className="size-4" />
            </ToolButton>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <ToolButton
              label={t.bold}
              pressed={active.style.bold}
              onClick={() => style({ bold: !active.style.bold })}
            >
              <Bold aria-hidden className="size-4" />
            </ToolButton>
            <ToolButton
              label={t.italic}
              pressed={active.style.italic}
              onClick={() => style({ italic: !active.style.italic })}
            >
              <Italic aria-hidden className="size-4" />
            </ToolButton>
            <ToolButton
              label={t.underline}
              pressed={active.style.underline}
              onClick={() => style({ underline: !active.style.underline })}
            >
              <Underline aria-hidden className="size-4" />
            </ToolButton>
            <span aria-hidden className="mx-1 h-5 w-px bg-border" />
            <div
              role="radiogroup"
              aria-label={t.align}
              className="flex items-center gap-1"
            >
              {TEXT_ALIGNS.map((align) => {
                const Icon = ALIGN_ICON[align];
                return (
                  <ToolButton
                    key={align}
                    role="radio"
                    label={t.aligns[align]}
                    pressed={active.style.align === align}
                    onClick={() => style({ align })}
                  >
                    <Icon aria-hidden className="size-4" />
                  </ToolButton>
                );
              })}
            </div>
          </div>
          <div
            role="radiogroup"
            aria-label={t.color}
            className="flex items-center gap-2"
          >
            <span className="text-xs text-muted-foreground">{t.color}</span>
            {TEXT_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                role="radio"
                aria-checked={active.style.color === color}
                aria-label={t.colors[color]}
                title={t.colors[color]}
                onClick={() => style({ color })}
                className={cn(
                  "size-6 rounded-button ring-offset-2 ring-offset-page",
                  SWATCH_CLASS[color],
                  active.style.color === color && "ring-2 ring-ring",
                  FOCUS,
                )}
              />
            ))}
          </div>
        </div>
      ) : null}

      <ol className="grid gap-2">
        {blocks.map((block, index) => {
          const n = index + 1;
          const isActive = index === activeIndex;
          const heading =
            block.type === "heading1" || block.type === "heading2";
          const list = block.type === "bullets" || block.type === "numbered";
          return (
            <li
              key={block.id}
              className={cn(
                "grid gap-1.5 rounded-2xl border bg-card p-2.5",
                isActive
                  ? "border-primary ring-2 ring-ring/30"
                  : "border-border",
              )}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveId(block.id)}
                  aria-pressed={isActive}
                  className={cn(
                    "min-w-0 flex-1 truncate rounded-button px-2 py-1 text-start text-xs font-semibold text-ink-heading",
                    FOCUS,
                  )}
                >
                  {t.section(n, t.types[block.type])}
                </button>
                <ToolButton
                  label={t.moveUp(n)}
                  onClick={() => commit(moveBlock(blocks, index, -1))}
                >
                  <ArrowUp aria-hidden className="size-3.5" />
                </ToolButton>
                <ToolButton
                  label={t.moveDown(n)}
                  onClick={() => commit(moveBlock(blocks, index, 1))}
                >
                  <ArrowDown aria-hidden className="size-3.5" />
                </ToolButton>
                <ToolButton
                  label={t.duplicate(n)}
                  onClick={() => commit(duplicateBlock(blocks, index))}
                >
                  <Copy aria-hidden className="size-3.5" />
                </ToolButton>
                <ToolButton
                  label={t.remove(n)}
                  onClick={() => commit(blocks.filter((_, i) => i !== index))}
                >
                  <Trash2 aria-hidden className="size-3.5" />
                </ToolButton>
              </div>
              {/* The text field shows the section's own font, weight, slant and alignment, so what
                  you type looks like the result. Large sizes are capped to fit the panel. */}
              <textarea
                aria-label={t.sectionText(n)}
                aria-describedby={list ? `${block.id}-hint` : undefined}
                value={block.text}
                rows={
                  list
                    ? Math.max(3, block.text.split("\n").length)
                    : heading
                      ? 1
                      : 3
                }
                onFocus={() => setActiveId(block.id)}
                onChange={(event) =>
                  update(index, { ...block, text: event.target.value })
                }
                className={cn(
                  "field-sizing-content min-h-9 w-full resize-y rounded-xl border border-input bg-card px-3 py-2 text-ink",
                  FAMILY_CLASS[block.style.family],
                  COLOR_CLASS[block.style.color],
                  FOCUS,
                )}
                style={{
                  ...blockStyle(block.style, heading),
                  fontSize: `${Math.min(block.style.size, 20)}px`,
                }}
              />
              {list ? (
                <p
                  id={`${block.id}-hint`}
                  className="px-1 text-xs text-muted-foreground"
                >
                  {t.listHint}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={add}
        className="self-start"
      >
        <Plus aria-hidden />
        {t.add}
      </Button>
    </fieldset>
  );
}
