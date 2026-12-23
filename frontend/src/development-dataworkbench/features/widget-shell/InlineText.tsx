import { useEffect, useRef, type CSSProperties, type ElementType } from "react";
import { cn } from "cn";

import { continueFieldList } from "./typed-field";
import { overflows, widgetContentBox } from "./text-fit";

// Text typed straight into the widget (owner request 2026-12-11, Canva-style editing). Outside edit
// mode it is the plain element. In edit mode the same element becomes a plain-text field
// (contenteditable "plaintext-only", never HTML: R-25), with a name and role="textbox" (R-21) and a
// dashed outline while focused (R-20). The text is applied when the field loses focus; Enter does
// that for a one-line field, and Escape applies it and leaves edit mode.
// `nodrag nopan nowheel`: selecting text never moves the canvas. The element is keyed by its value,
// so a change from elsewhere (Properties, undo) replaces what the field shows.
// `fitBox` (a text widget's body, owner request 2026-12-13): the text must fit the widget's content
// box, so typing stops at its edge and a paste keeps only the part that fits; `onFull` says so.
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
  fitBox = false,
  plain = false,
  lists = false,
  onFull,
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
  fitBox?: boolean;
  /** No outline of its own: the frame round it already shows that it is being edited. */
  plain?: boolean;
  /** Lines may be lists: Enter goes on with the list the caret is in. */
  lists?: boolean;
  /** Typing or a paste reached the edge of the box. */
  onFull?: () => void;
}) {
  const Tag = as;
  const ref = useRef<HTMLElement>(null);
  const fullRef = useRef(onFull);
  useEffect(() => {
    fullRef.current = onFull;
  });

  // Typing: refused once the box is full, and a key that overflowed it is taken back. React's
  // onBeforeInput does not carry inputType, so the native events are used.
  useEffect(() => {
    const field = ref.current;
    if (!editing || !fitBox || !field) return;
    const box = () => widgetContentBox(field);
    const isInsert = (type: string) => type.startsWith("insert") && type !== "insertFromPaste";
    const before = (event: InputEvent) => {
      if (isInsert(event.inputType) && overflows(box())) {
        event.preventDefault();
        fullRef.current?.();
      }
    };
    const after = (event: Event) => {
      const input = event as InputEvent;
      if (!isInsert(input.inputType) || !overflows(box())) return;
      const added = input.data?.length ?? 1;
      const selection = window.getSelection();
      const node = selection?.anchorNode;
      const offset = selection?.anchorOffset ?? 0;
      if (selection?.isCollapsed && node?.nodeType === Node.TEXT_NODE && offset >= added) {
        const range = document.createRange();
        range.setStart(node, offset - added);
        range.setEnd(node, offset);
        range.deleteContents();
      }
      fullRef.current?.();
    };
    field.addEventListener("beforeinput", before);
    field.addEventListener("input", after);
    return () => {
      field.removeEventListener("beforeinput", before);
      field.removeEventListener("input", after);
    };
  }, [editing, fitBox, value]);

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
      ref={ref}
      spellCheck
      onPaste={
        fitBox
          ? (event: React.ClipboardEvent<HTMLElement>) => {
              // Only plain text, and only as much of it as fits.
              event.preventDefault();
              const text = event.clipboardData.getData("text/plain");
              if (pasteToFit(event.currentTarget, multiline ? text : text.replace(/\s*\n\s*/g, " ")))
                onFull?.();
            }
          : undefined
      }
      onBlur={(event: React.FocusEvent<HTMLElement>) => {
        const text = event.currentTarget.innerText.replace(/\n$/, "");
        const next = multiline ? text : text.replace(/\s*\n\s*/g, " ");
        if (next !== value) onCommit(next);
      }}
      onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
        // Keys stay in the field: the canvas never reads Delete or the arrows from here.
        event.stopPropagation();
        if (event.key === "Enter" && lists && !event.shiftKey && !event.nativeEvent.isComposing && continueFieldList(event.currentTarget)) {
          event.preventDefault();
        } else if (event.key === "Enter" && !multiline) {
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
        plain
          ? "outline-none"
          : "outline-1 outline-offset-2 outline-dashed outline-primary/40 focus:outline-2 focus:outline-primary",
        "empty:before:text-ink-muted empty:before:content-[attr(data-placeholder)]",
      )}
      style={style}
    >
      {value}
    </Tag>
  );
}

// Puts `text` at the caret, cut to the longest start that keeps the box from overflowing (found by
// halving), and leaves the caret after it. True when some of it was left out.
function pasteToFit(field: HTMLElement, text: string): boolean {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !field.contains(selection.anchorNode)) return false;
  const range = selection.getRangeAt(0);
  range.deleteContents();
  const node = document.createTextNode(text);
  range.insertNode(node);
  const box = widgetContentBox(field);
  let cut = false;
  if (overflows(box)) {
    cut = true;
    let low = 0;
    let high = text.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      node.data = text.slice(0, mid);
      if (overflows(box)) high = mid - 1;
      else low = mid;
    }
    // Ends at a word where it can.
    const part = text.slice(0, low);
    const space = part.search(/\s\S*$/);
    node.data = space > low / 2 && low < text.length ? part.slice(0, space) : part;
  }
  const caret = document.createRange();
  caret.setStartAfter(node);
  caret.collapse(true);
  selection.removeAllRanges();
  selection.addRange(caret);
  field.normalize();
  return cut;
}
