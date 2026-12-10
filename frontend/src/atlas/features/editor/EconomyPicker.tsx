import { useId, useMemo, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { Popover } from "radix-ui";
import { cn } from "cn";

import { messages } from "@/atlas/platform/messages";

const m = messages.request;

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
}: {
  /** The trigger's id, so the field's label names it. */
  id: string;
  options: readonly string[];
  value: readonly string[];
  onChange: (names: string[]) => void;
}) {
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
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-left text-base",
            value.length ? "text-ink" : "text-ink-muted",
            FOCUS,
          )}
        >
          <span className="truncate">
            {value.length ? m.economiesCount(value.length) : m.economiesChoose}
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
              aria-label={m.economiesSearch}
              aria-controls={listId}
              placeholder={m.economiesSearch}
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
                  {m.economiesNone}
                </li>
              ) : (
                shown.map((name) => {
                  const checked = value.includes(name);
                  return (
                    <li key={name}>
                      <label
                        className={cn(
                          "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm hover:bg-accent has-[:focus-visible]:bg-accent",
                          checked
                            ? "font-semibold text-ink-heading"
                            : "text-ink",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(name)}
                          className="peer sr-only"
                        />
                        <span
                          aria-hidden
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded border peer-focus-visible:outline-2 peer-focus-visible:outline-ring",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-line-strong",
                          )}
                        >
                          {checked ? <Check className="size-3" /> : null}
                        </span>
                        {name}
                      </label>
                    </li>
                  );
                })
              )}
            </ul>
            {value.length ? (
              <button
                type="button"
                onClick={() => onChange([])}
                className={cn(
                  "self-end rounded-md px-2 py-1 text-xs font-semibold text-ink-muted hover:text-ink",
                  FOCUS,
                )}
              >
                {m.economiesClear}
              </button>
            ) : null}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {value.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((name) => (
            <li key={name}>
              <span className="inline-flex items-center gap-1 rounded-full bg-tint py-1 ps-3 pe-1 text-sm font-medium text-ink-heading">
                {name}
                <button
                  type="button"
                  aria-label={m.economyRemove(name)}
                  onClick={() => onChange(value.filter((n) => n !== name))}
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full hover:bg-tint-hover",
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
