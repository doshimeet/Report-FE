import { useId, useMemo, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Popover } from "radix-ui";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.request;

/** The picker's words, so it can list other things than economies. */
export interface PickerCopy {
  choose: string;
  count: (n: number) => string;
  search: string;
  none: string;
}

const ECONOMIES: PickerCopy = {
  choose: m.economiesChoose,
  count: m.economiesCount,
  search: m.economiesSearch,
  none: m.economiesNone,
};

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). A dropdown of economies with a search box and a tick list (several can be
// chosen), and the chosen ones as removable chips under it. Native checkboxes give the checked
// state and keyboard use (R-21); a chosen row shows a tick and bold text, not colour alone (R-20).
// PROPOSED (R-35): 44px trigger, 280px list height.
export function EconomyPicker({
  id,
  options,
  value,
  onChange,
  copy = ECONOMIES,
  listed = value,
  max,
  describedBy,
}: {
  /** The trigger's id, so the field's label names it. */
  id: string;
  options: readonly string[];
  value: readonly string[];
  onChange: (names: string[]) => void;
  copy?: PickerCopy;
  /** The chosen names shown under the dropdown, when some of them are already shown elsewhere. */
  listed?: readonly string[];
  /** The most names that can be chosen. The others cannot be ticked once it is reached. */
  max?: number;
  /** The id of the error said about the field. */
  describedBy?: string;
}) {
  const full = max !== undefined && value.length >= max;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listId = useId();
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Chosen names not on the list (typed earlier, or from a sample) stay choosable.
    const all = [
      ...value.filter((name) => !options.includes(name)),
      ...options,
    ];
    return q ? all.filter((name) => name.toLowerCase().includes(q)) : all;
  }, [options, query, value]);

  function toggle(name: string) {
    onChange(
      value.includes(name) ? value.filter((n) => n !== name) : [...value, name],
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <Popover.Trigger
          id={id}
          aria-describedby={describedBy}
          className={cn(
            "flex h-9 w-full max-w-64 items-center justify-between gap-2 rounded-button border border-input bg-card px-3 text-left text-sm pointer-coarse:h-11",
            value.length ? "text-ink" : "text-ink-muted",
            FOCUS,
          )}
        >
          <span className="truncate">
            {value.length ? copy.count(value.length) : copy.choose}
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-muted" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 flex w-[var(--radix-popover-trigger-width)] min-w-64 flex-col gap-2 rounded-xl border border-border bg-popover p-2 shadow-lg"
          >
            <input
              type="search"
              aria-label={copy.search}
              aria-controls={listId}
              placeholder={copy.search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={cn(
                "h-9 rounded-md border border-input bg-card px-2.5 text-sm",
                FOCUS,
              )}
            />
            <ul
              id={listId}
              className="max-h-[280px] overflow-y-auto overscroll-contain"
            >
              {shown.length === 0 ? (
                <li className="px-2.5 py-2 text-sm text-ink-muted">
                  {copy.none}
                </li>
              ) : (
                shown.map((name) => {
                  const checked = value.includes(name);
                  return (
                    <li key={name}>
                      <label
                        className={cn(
                          "my-0.5 flex min-h-9 cursor-pointer items-center rounded-md px-2.5 text-sm",
                          "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ring has-[:focus-visible]:outline-solid",
                          // Filled while chosen, with no tick (owner request 2026-12-12).
                          checked ? "bg-chosen font-semibold text-white" : "text-ink hover:bg-accent",
                          full && !checked && "cursor-not-allowed text-ink-muted hover:bg-transparent",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={full && !checked}
                          onChange={() => toggle(name)}
                          className="sr-only"
                        />
                        {name}
                      </label>
                    </li>
                  );
                })
              )}
            </ul>
            {full ? (
              <p role="status" className="px-2.5 text-xs text-ink-muted">
                {m.pickerFull(max)}
              </p>
            ) : null}
            {value.length ? (
              <button
                type="button"
                onClick={() => onChange([])}
                className={cn(
                  "self-end rounded-button px-2 py-1 text-xs font-semibold text-ink-muted hover:text-ink",
                  FOCUS,
                )}
              >
                {m.economiesClear}
              </button>
            ) : null}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {listed.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {listed.map((name) => (
            <li key={name}>
              <span className="inline-flex items-center gap-1 rounded-[6px] bg-tint py-0.5 ps-2.5 pe-0.5 text-[0.8125rem] font-medium text-ink-heading">
                {name}
                <button
                  type="button"
                  aria-label={m.economyRemove(name)}
                  onClick={() => onChange(value.filter((n) => n !== name))}
                  className={cn(
                    "flex size-6 items-center justify-center rounded-button hover:bg-tint-hover",
                    FOCUS,
                  )}
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
