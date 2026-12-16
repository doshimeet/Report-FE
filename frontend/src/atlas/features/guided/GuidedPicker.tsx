import { Check, ChevronRight, Plus, Search } from "lucide-react";
import { Dialog, Popover } from "radix-ui";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { messages } from "@/atlas/platform/messages";

import styles from "./guided-picker.module.css";

const m = messages.guidedIntake;
const sheetBreakpoint = "(max-width: 640px)";

function subscribeToViewport(listener: () => void) {
  const viewport = window.matchMedia(sheetBreakpoint);
  viewport.addEventListener("change", listener);
  return () => viewport.removeEventListener("change", listener);
}

interface Selection {
  key: string;
  name: string;
  dataset?: string;
  unit?: string | null;
  definition?: string | null;
}

type IndicatorMetadata = { unit: string | null; definition: string | null };
type LoadMetadata<Item> = (item: Item, signal: AbortSignal) => Promise<IndicatorMetadata>;

interface PickerProps<Item> {
  action: string;
  searchLabel: string;
  searchHint: string;
  initialLabel: string;
  initialItems: Item[];
  selected: Item[];
  describe: (item: Item) => Selection;
  find: (query: string, signal: AbortSignal) => Promise<Item[]>;
  toggle: (item: Item, selected: boolean) => void;
  loadMetadata?: LoadMetadata<Item>;
}

function ResultRow<Item>({ item, selection, checked, toggle, loadMetadata }: {
  item: Item;
  selection: Selection;
  checked: boolean;
  toggle: PickerProps<Item>["toggle"];
  loadMetadata?: LoadMetadata<Item>;
}) {
  const [metadata, setMetadata] = useState<IndicatorMetadata | "loading" | "error" | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function loadDefinition() {
    if (!loadMetadata || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setMetadata("loading");
    try {
      const result = await loadMetadata(item, controller.signal);
      if (!controller.signal.aborted) setMetadata(result);
    } catch {
      if (!controller.signal.aborted) setMetadata("error");
    } finally {
      request.current = null;
    }
  }

  const details = typeof metadata === "object" ? metadata : null;
  const unit = details?.unit ?? selection.unit;
  const excerpt = selection.definition?.trim().replace(/(?:\.{3}|…)+$/, "");
  return (
    <li className={styles.result}>
      <button type="button" className={styles.option} aria-pressed={checked}
        onClick={() => toggle(item, checked)}>
        <span className={styles.check} aria-hidden="true">{checked && <Check size={13} strokeWidth={2.5} />}</span>
        <span className={styles.optionText}>
          <span className={styles.optionName}>{selection.name}</span>
          {(selection.dataset || unit) && (
            <span className={styles.metadata}>{[selection.dataset, unit].filter(Boolean).join(" · ")}</span>
          )}
        </span>
      </button>
      {loadMetadata && (
        <details className={styles.definition} onToggle={(event) => {
          if (event.currentTarget.open && metadata === null) void loadDefinition();
        }}>
          <summary aria-label={`${m.viewDefinition} for ${selection.name}`}>
            <ChevronRight size={13} aria-hidden="true" />{m.viewDefinition}
          </summary>
          {metadata === "loading" && <p role="status">{m.loadingDefinition}</p>}
          {metadata === "error" && (
            <>
              <p role="status">{m.definitionError}</p>
              {excerpt && <p>{excerpt}…</p>}
              <button type="button" className={styles.retry} onClick={() => void loadDefinition()}>{m.retrySearch}</button>
            </>
          )}
          {details && <p>{details.definition || (excerpt ? `${excerpt}…` : m.definitionUnavailable)}</p>}
        </details>
      )}
    </li>
  );
}

type SearchResult<Item> = { items: Item[] } | { failed: true };

function PickerContents<Item>({ props, heading, close }: {
  props: PickerProps<Item>;
  heading: ReactNode;
  close: () => void;
}) {
  const { describe, find, initialItems, initialLabel, loadMetadata, searchHint, searchLabel, selected, toggle } = props;
  const fieldId = useId();
  const resultsId = useId();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchResult<Item> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void find(term, controller.signal).then(
        (items) => { if (!controller.signal.aborted) setResult({ items }); },
        () => { if (!controller.signal.aborted) setResult({ failed: true }); },
      );
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [attempt, find, term]);

  const searching = term.length >= 2;
  const failed = result !== null && "failed" in result;
  const items = searching ? (result && "items" in result ? result.items : []) : term ? [] : initialItems;
  const checked = new Set(selected.map((item) => describe(item).key));
  let status = term ? m.searchMinimum : searchHint;
  if (searching) status = failed ? m.searchError : result ? m.nothingFound : m.searching;

  return (
    <>
      <div className={styles.header}>
        {heading}
        <div className={styles.search}>
          <label className="sr-only" htmlFor={fieldId}>{searchLabel}</label>
          <Search size={16} aria-hidden="true" />
          <input id={fieldId} type="search" placeholder={searchLabel} value={query} maxLength={100}
            autoComplete="off" aria-controls={resultsId}
            onChange={(event) => {
              const value = event.target.value;
              if (value.trim() !== term) setResult(null);
              setQuery(value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }} />
        </div>
      </div>
      <div className={styles.results} id={resultsId}>
        {items.length > 0 ? (
          <>
            <p className={styles.resultsLabel}>{searching ? m.results : initialLabel}</p>
            <ul>
              {items.map((item) => {
                const selection = describe(item);
                return <ResultRow key={selection.key} item={item} selection={selection} checked={checked.has(selection.key)}
                  toggle={toggle} loadMetadata={loadMetadata} />;
              })}
            </ul>
          </>
        ) : (
          <div className={styles.empty}>
            <p role="status">{status}</p>
            {searching && failed && (
              <button type="button" className={styles.retry} onClick={() => {
                setResult(null);
                setAttempt((count) => count + 1);
              }}>{m.retrySearch}</button>
            )}
          </div>
        )}
      </div>
      <div className={styles.footer}>
        <span>{m.pickerSelected(selected.length)}</span>
        <button type="button" className={styles.done} onClick={close}>{m.pickerDone}</button>
      </div>
    </>
  );
}

export function GuidedPicker<Item>(props: PickerProps<Item>) {
  const headingId = useId();
  const sheetTitle = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const sheet = useSyncExternalStore(subscribeToViewport, () => window.matchMedia(sheetBreakpoint).matches, () => false);
  const trigger = <button type="button" className={styles.add}><Plus size={15} aria-hidden="true" />{props.action}</button>;
  const close = () => setOpen(false);

  if (sheet) {
    return (
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={`${styles.picker} ${styles.sheet}`} aria-describedby={undefined}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              sheetTitle.current?.focus();
            }}>
            <PickerContents props={props} close={close} heading={
              <Dialog.Title asChild><h2 ref={sheetTitle} className={styles.title} tabIndex={-1}>{props.action}</h2></Dialog.Title>
            } />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={styles.picker} data-wide={Boolean(props.loadMetadata)} aria-labelledby={headingId}
          align="start" sideOffset={8} collisionPadding={16}>
          <PickerContents props={props} close={close} heading={
            <h2 id={headingId} className={styles.title}>{props.action}</h2>
          } />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
