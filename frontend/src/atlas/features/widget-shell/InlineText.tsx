import type { CSSProperties, ElementType } from "react";
import { cn } from "cn";

// Text typed straight into the widget (owner request 2026-12-11, Canva-style editing). Outside edit
// mode it is the plain element. In edit mode the same element becomes a plain-text field
// (contenteditable "plaintext-only", never HTML: R-25), with a name and role="textbox" (R-21) and a
// dashed outline while focused (R-20). The text is applied when the field loses focus; Enter does
// that for a one-line field, and Escape applies it and leaves edit mode.
// `nodrag nopan nowheel`: selecting text never moves the canvas. The element is keyed by its value,
// so a change from elsewhere (Properties, undo) replaces what the field shows.
export function InlineText({
  as = "p",
  value,
  editing,
  label,
  placeholder,
  multiline = false,
  onCommit,
  onDone,
  className,
  style,
}: {
  as?: ElementType;
  value: string;
  editing: boolean;
  /** The field's accessible name, for example "Title". */
  label: string;
  /** Shown while the field is empty. */
  placeholder?: string;
  multiline?: boolean;
  onCommit: (text: string) => void;
  /** Escape: leave edit mode. */
  onDone?: () => void;
  className?: string;
  style?: CSSProperties;
}) {
  const Tag = as;
  if (!editing) {
    return (
      <Tag className={className} style={style}>
        {value}
      </Tag>
    );
  }
  return (
    <Tag
      key={value}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      aria-multiline={multiline}
      data-inline-text
      data-placeholder={placeholder}
      spellCheck
      onBlur={(event: React.FocusEvent<HTMLElement>) => {
        const text = event.currentTarget.innerText.replace(/\n$/, "");
        const next = multiline ? text : text.replace(/\s*\n\s*/g, " ");
        if (next !== value) onCommit(next);
      }}
      onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
        // Keys stay in the field: the canvas never reads Delete or the arrows from here.
        event.stopPropagation();
        if (event.key === "Enter" && !multiline) {
          event.preventDefault();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.currentTarget.blur();
          onDone?.();
        }
      }}
      className={cn(
        className,
        "nodrag nopan nowheel min-w-8 cursor-text rounded-sm whitespace-pre-wrap",
        "outline-1 outline-offset-2 outline-dashed outline-primary/40 focus:outline-2 focus:outline-primary",
        "empty:before:text-ink-muted empty:before:content-[attr(data-placeholder)]",
      )}
      style={style}
    >
      {value}
    </Tag>
  );
}
