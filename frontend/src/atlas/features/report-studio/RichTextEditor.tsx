import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Italic, List, ListOrdered, Strikethrough, Underline } from "lucide-react";

import type { TextContent } from "@/atlas/services/types";

import { IconButton } from "./StudioChrome";
import { paintText, readText } from "./rich-text";
import styles from "./studio.module.css";

const commands = [
  { icon: Bold, label: "Bold", command: "bold" }, { icon: Italic, label: "Italic", command: "italic" },
  { icon: Underline, label: "Underline", command: "underline" }, { icon: Strikethrough, label: "Strikethrough", command: "strikeThrough" },
  { icon: List, label: "Bulleted list", command: "insertUnorderedList" }, { icon: ListOrdered, label: "Numbered list", command: "insertOrderedList" },
  { icon: AlignLeft, label: "Align left", command: "justifyLeft" }, { icon: AlignCenter, label: "Align center", command: "justifyCenter" },
  { icon: AlignRight, label: "Align right", command: "justifyRight" }, { icon: AlignJustify, label: "Justify", command: "justifyFull" },
] as const;
const signature = (text: TextContent) => JSON.stringify(text.blocks);

export function RichTextEditor({ initial, change, onDone, inline = false }: {
  initial: TextContent; change: (text: TextContent) => void; onDone?: () => void; inline?: boolean;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const starting = useRef(initial);
  const displayed = useRef(signature(initial));
  const [active, setActive] = useState<string[]>([]);
  useLayoutEffect(() => {
    if (!editor.current) return;
    paintText(editor.current, starting.current);
    if (inline) editor.current.focus({ preventScroll: true });
  }, [inline]);

  useEffect(() => {
    const node = editor.current;
    const next = signature(initial);
    if (!node || next === displayed.current || node.parentElement?.contains(document.activeElement)) return;
    paintText(node, initial);
    range.current = null;
    displayed.current = next;
  }, [initial]);

  function remember() {
    const selection = window.getSelection();
    if (!selection?.rangeCount || !editor.current?.contains(selection.anchorNode)) return;
    range.current = selection.getRangeAt(0).cloneRange();
    setActive(commands.filter(({ command }) => document.queryCommandState(command)).map(({ command }) => command));
  }
  function save() {
    if (editor.current) {
      const next = readText(editor.current);
      const current = signature(next);
      if (current !== displayed.current) {
        displayed.current = current;
        change(next);
      }
    }
    remember();
  }
  function apply(command: string, value?: string) {
    const node = editor.current;
    const selection = window.getSelection();
    if (!node || !selection) return;
    node.focus({ preventScroll: true });
    if (range.current && node.contains(range.current.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(range.current);
    }
    document.execCommand(command, false, value);
    save();
  }

  return <div className={`${styles.richEditor} nodrag nopan`} data-inline={inline || undefined}
    onKeyDown={(event) => { if (event.key === "Escape" && onDone) { event.stopPropagation(); onDone(); } }}>
    <div role="toolbar" aria-label="Text formatting" className={styles.richToolbar}>
      <select aria-label="Text style" defaultValue="" onChange={(event) => {
        apply("formatBlock", event.target.value);
        event.target.value = "";
      }}>
        <option value="" disabled>Style</option><option value="p">Paragraph</option>
        <option value="h2">Heading</option><option value="h3">Subheading</option><option value="blockquote">Quote</option>
      </select>
      <select aria-label="Font" defaultValue="" onChange={(event) => { apply("fontName", event.target.value); event.target.value = ""; }}>
        <option value="" disabled>Font</option><option value="Open Sans">Open Sans</option>
        <option value="Georgia">Georgia</option><option value="Roboto Mono">Roboto Mono</option>
      </select>
      <select aria-label="Font size" defaultValue="" onChange={(event) => { apply("fontSize", event.target.value); event.target.value = ""; }}>
        <option value="" disabled>Size</option>
        {[10, 12, 16, 18, 24, 32, 48].map((size, index) => <option key={size} value={index + 1}>{size} px</option>)}
      </select>
      <input type="color" aria-label="Text color" title="Text color" defaultValue="#15283b"
        onChange={(event) => apply("foreColor", event.currentTarget.value)} />
      {commands.map(({ icon, label, command }) => <IconButton key={command} icon={icon} label={label}
        aria-pressed={active.includes(command)} onMouseDown={(event) => event.preventDefault()} onClick={() => apply(command)} />)}
      {onDone && <button type="button" className={styles.editorDone} onClick={onDone}>Done</button>}
    </div>
    <div ref={editor} contentEditable role="textbox" aria-label="Widget text" aria-multiline
      data-placeholder="Type text here" className={`${styles.richInput} nowheel`} suppressContentEditableWarning
      onInput={save} onKeyUp={remember} onMouseUp={remember} onBlur={remember}
      onPaste={(event) => { event.preventDefault(); apply("insertText", event.clipboardData.getData("text/plain")); }} />
  </div>;
}
