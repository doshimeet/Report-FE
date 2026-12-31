import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CornerDownLeft, Loader2, Search, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "cn";

import { markedParts } from "@/development-dataworkbench/domain/search";
import { messages } from "@/development-dataworkbench/platform/messages";
import { readCanvas, useSearchStore } from "@/development-dataworkbench/state/search-store";

import { useSearch, type SearchRow, type SearchTab } from "./use-search";

const m = messages.search;
const FOCUS = "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
const KEY = "ms-1 inline-block rounded-[4px] border border-line-strong/40 bg-card px-1.5 font-sans text-[11px] leading-[1.125rem] text-ink-heading";

// The search over the whole workbench (owner request 2026-12-30): one window over any page, opened with the Search
// button or Cmd+K (Ctrl+K). The focus stays in the field: Up and Down move through the results, Tab changes the tab,
// Enter opens, Escape closes. The rows are options of a listbox, so a screen reader says each one as it is reached.
export default function SearchWindow() {
  const open = useSearchStore((state) => state.open);
  const setOpen = useSearchStore((state) => state.setOpen);
  const chose = useRef(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-scrim data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
        <Dialog.Content
          data-print-hide
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const back = (chose.current ? document.getElementById("canvas-main") : null) ?? useSearchStore.getState().from;
            chose.current = false;
            if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
          }}
          className="chrome-reset fixed inset-x-0 top-[min(7rem,10dvh)] z-[61] mx-auto flex max-h-[80dvh] w-[min(47.5rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-md border border-line-strong/40 bg-popover text-ink shadow-2xl outline-none"
        >
          <Dialog.Title className="sr-only">{m.title}</Dialog.Title>
          <SearchBody
            onDone={(chosen) => {
              chose.current = chosen;
              setOpen(false);
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Marked({ text, words }: { text: string; words: string[] }) {
  if (words.length === 0) return text;
  return markedParts(text, words).map((part, index) =>
    part.hit ? (
      <mark key={index} className="rounded-[2px] bg-primary/20 font-bold text-inherit">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}

/** Made anew each time the window opens, so it starts empty. */
function SearchBody({ onDone }: { onDone: (chosen: boolean) => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<SearchTab>("all");
  const [canvas, setCanvas] = useState(readCanvas);
  const { groups, found, typing, words, tabs, counts, loading, notes, leave } = useSearch(query, tab, canvas);
  // The row the keys are on, by its id: rows that come in later do not move it.
  const [on, setOn] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const alive = useRef(true);
  const waiting = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (waiting.current) leave();
    };
  }, [leave]);

  const rows = groups.flatMap((group) => group.rows);
  const active = rows.find((row) => row.id === on) ?? rows[0];
  const optionId = (row: SearchRow) => `${id}-${row.id}`;

  const moveTo = (row: SearchRow | undefined) => {
    if (!row) return;
    setOn(row.id);
    requestAnimationFrame(() => document.getElementById(optionId(row))?.scrollIntoView({ block: "nearest" }));
  };
  const changeTab = (next: SearchTab) => {
    setTab(next);
    setOn(null);
  };
  const choose = async (row: SearchRow) => {
    if (row.locked || working) return;
    setFailed(null);
    // The window closes first, so what opens next (a sheet, another page) gets the focus.
    if (!row.working) {
      onDone(true);
      requestAnimationFrame(() => void row.run());
      return;
    }
    setWorking(row.working);
    waiting.current = true;
    const ok = await row.run();
    waiting.current = false;
    if (!alive.current) return;
    if (ok === false) {
      setWorking(null);
      setFailed(row.failed ?? m.openFailed);
      return;
    }
    onDone(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Letters being put together (Chinese, Japanese) use Enter and the arrows themselves.
    if (event.nativeEvent.isComposing) return;
    const at = active ? rows.indexOf(active) : -1;
    if (event.key === "ArrowDown") moveTo(rows[(at + 1) % rows.length]);
    else if (event.key === "ArrowUp") moveTo(rows[(at - 1 + rows.length) % rows.length]);
    else if (event.key === "Tab" && !event.altKey && !event.ctrlKey && !event.metaKey)
      changeTab(tabs[(tabs.indexOf(tab) + (event.shiftKey ? -1 : 1) + tabs.length) % tabs.length]);
    else if (event.key === "Enter") {
      if (active) void choose(active);
    } else return;
    event.preventDefault();
  };

  const status = working ?? (failed ?? (loading ? m.loading : found > 0 ? m.count(found) : typing ? m.none(query.trim()) : m.empty[tab]));
  return (
    <>
      <div className="flex shrink-0 items-center gap-3 px-4 pt-3.5 pb-2.5">
        <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <input
          type="text"
          role="combobox"
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-label={m.openLabel}
          aria-describedby={`${id}-hint`}
          aria-expanded={rows.length > 0}
          aria-autocomplete="list"
          aria-controls={`${id}-list`}
          aria-activedescendant={active ? optionId(active) : undefined}
          placeholder={m.placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            // Read again: the report may have been finished while the window is open.
            setCanvas(readCanvas);
            setOn(null);
            setFailed(null);
          }}
          onKeyDown={onKeyDown}
          className="h-9 min-w-0 flex-1 bg-transparent text-base text-ink-heading outline-none placeholder:text-ink-muted"
        />
        {loading || working ? <Loader2 aria-hidden className="size-4 shrink-0 text-ink-muted motion-safe:animate-spin" /> : null}
        <button
          type="button"
          aria-label={m.close}
          title={m.close}
          onClick={() => onDone(false)}
          className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-button text-ink-muted hover:bg-accent hover:text-ink pointer-coarse:size-11", FOCUS)}
        >
          <X aria-hidden className="size-[18px]" />
        </button>
      </div>
      <span id={`${id}-hint`} className="sr-only">
        {m.hint}
      </span>
      {/* The tabs are pressed here; from the keyboard, Tab in the field goes through them. */}
      <div role="group" aria-label={m.tabsLabel} className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-3.5 pb-2.5">
        {tabs.map((one) => (
          <button
            key={one}
            type="button"
            tabIndex={-1}
            aria-pressed={tab === one}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => changeTab(one)}
            className={cn(
              "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-button px-2.5 text-[13px] whitespace-nowrap pointer-coarse:h-11",
              tab === one ? "bg-primary font-semibold text-primary-foreground" : "font-medium text-ink-muted hover:bg-accent hover:text-ink",
            )}
          >
            {m.tabs[one]}
            {counts[one] ? <span className="text-xs font-normal tabular-nums">{counts[one]}</span> : null}
          </button>
        ))}
      </div>

      <div
        id={`${id}-list`}
        role="listbox"
        aria-label={m.resultsLabel}
        aria-busy={working !== null}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-1 pb-2"
      >
        {groups.map((group) => (
          <div key={group.id} role="group" aria-labelledby={`${id}-${group.id}-title`}>
            {group.id === "ask" && found === 0 ? <p className="px-2.5 pt-3 pb-1 text-sm text-ink-muted">{loading ? m.loading : m.none(query.trim())}</p> : null}
            <p id={`${id}-${group.id}-title`} className="px-2.5 pt-2.5 pb-1 text-xs font-semibold text-ink-muted">
              {group.title}
            </p>
            {group.rows.map((row) => {
              const current = row === active;
              return (
                <div
                  key={row.id}
                  id={optionId(row)}
                  role="option"
                  aria-selected={current}
                  aria-disabled={row.locked || working ? true : undefined}
                  onMouseMove={() => {
                    if (!current) setOn(row.id);
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => void choose(row)}
                  className={cn(
                    // The bar at its start says which row the keys are on, not the fill alone (R-20).
                    "flex min-h-9 cursor-pointer items-center gap-3 rounded-button border-s-2 border-transparent px-2.5 py-1.5 text-sm pointer-coarse:min-h-11",
                    current && "border-primary bg-tint",
                    row.locked && "cursor-default",
                  )}
                >
                  <row.Icon aria-hidden className={cn("size-[17px] shrink-0", row.locked ? "text-ink-muted" : "text-primary")} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate font-medium", row.locked ? "text-ink-muted" : "text-ink-heading")}>
                      <Marked text={row.title} words={group.id === "ask" ? [] : words} />
                    </span>
                    {row.line ? (
                      <span className="block truncate text-xs text-ink-muted">
                        <Marked text={row.line} words={words} />
                      </span>
                    ) : null}
                  </span>
                  <span className="max-w-[45%] shrink-0 truncate text-xs text-ink-muted">{row.locked ?? row.meta}</span>
                  {current && !row.locked ? (
                    <span aria-hidden className="inline-flex size-6 shrink-0 items-center justify-center rounded-button bg-primary text-primary-foreground">
                      {working ? <Loader2 className="size-3.5 motion-safe:animate-spin" /> : <CornerDownLeft className="size-3.5" />}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
        {groups.length === 0 ? <p className="px-2.5 py-6 text-center text-sm text-ink-muted">{loading ? m.loading : m.empty[tab]}</p> : null}
        {notes.map((note) => (
          <p key={note} className="px-2.5 pt-2 text-xs text-ink-muted">
            {note}
          </p>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-4 border-t border-line bg-page px-4 py-2 text-xs text-ink-muted">
        {working || failed ? (
          <span className={failed ? "font-medium text-destructive" : undefined}>{status}</span>
        ) : (
          <span aria-hidden className="hidden gap-4 sm:flex">
            <span>{m.keys.move}<kbd className={KEY}>↑</kbd><kbd className={KEY}>↓</kbd></span>
            <span>{m.keys.tab}<kbd className={KEY}>{m.keys.tabKey}</kbd></span>
            <span>{m.keys.open}<kbd className={KEY}>{m.keys.enter}</kbd></span>
          </span>
        )}
        <span aria-hidden className="ms-auto">{m.keys.close}<kbd className={KEY}>{m.keys.esc}</kbd></span>
        <span role="status" className="sr-only">
          {status}
        </span>
      </div>
    </>
  );
}
