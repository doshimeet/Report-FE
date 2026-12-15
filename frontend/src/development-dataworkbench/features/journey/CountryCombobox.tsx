import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { Search } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";

const m = messages.journey;
const MAX_SUGGESTIONS = 8;

// A text box that suggests countries as the person types (the ARIA 1.2 combobox pattern: the
// input keeps focus, arrows move the active option, Enter picks it, Escape closes; R-21). Names
// that start with the typed text come first. Presentational (R-27): the caller owns the value.
// `clearOnPick` empties the box after a pick (adding tags); otherwise it shows the picked name.
export function CountryCombobox({
  id,
  options,
  picked,
  onPick,
  placeholder,
  describedBy,
  invalid = false,
  exclude = [],
  clearOnPick = false,
  label,
}: {
  id: string;
  options: readonly string[];
  /** The chosen country, or "" (the box then shows what is typed). */
  picked: string;
  /** A pick from the list, or "" when the typed text no longer matches the pick. */
  onPick: (name: string) => void;
  placeholder?: string;
  describedBy?: string;
  invalid?: boolean;
  /** Names that are not offered (already chosen elsewhere). */
  exclude?: readonly string[];
  clearOnPick?: boolean;
  /** The accessible name, when no visible label points at the input. */
  label?: string;
}) {
  const listId = useId();
  const [query, setQuery] = useState(picked);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // A pick made elsewhere (or cleared) shows in the box: adjusted while rendering.
  const [lastPicked, setLastPicked] = useState(picked);
  if (picked !== lastPicked) {
    setLastPicked(picked);
    if (!clearOnPick) setQuery(picked);
  }

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const pool = options.filter((name) => !exclude.includes(name));
    const starts = pool.filter((name) => name.toLowerCase().startsWith(q));
    const contains = pool.filter(
      (name) =>
        !name.toLowerCase().startsWith(q) && name.toLowerCase().includes(q),
    );
    return [...starts, ...contains].slice(0, MAX_SUGGESTIONS);
  }, [exclude, options, query]);
  const expanded = open && query.trim() !== "" && query !== picked;

  function pick(name: string) {
    onPick(name);
    setQuery(clearOnPick ? "" : name);
    setOpen(false);
    setActive(0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!expanded) {
        setOpen(true);
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) =>
        suggestions.length
          ? (index + step + suggestions.length) % suggestions.length
          : 0,
      );
    } else if (event.key === "Enter") {
      if (expanded && suggestions[active]) {
        event.preventDefault();
        pick(suggestions[active]);
      }
    } else if (event.key === "Escape") {
      if (expanded) {
        event.preventDefault();
        setOpen(false);
      }
    }
  }

  return (
    <div className="relative">
      <Search
        aria-hidden
        className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
      />
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={
          expanded && suggestions[active] ? `${listId}-${active}` : undefined
        }
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(0);
          if (picked && event.target.value !== picked) onPick("");
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className={cn(
          "h-12 w-full rounded-xl border bg-card ps-10 pe-4 text-base text-ink placeholder:text-ink-muted",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
          invalid ? "border-error" : "border-line-strong",
        )}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={m.suggestions}
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 shadow-lg"
      >
        {suggestions.length === 0 ? (
          <li role="presentation" className="px-3 py-2 text-sm text-ink-muted">
            {m.noMatch}
          </li>
        ) : (
          suggestions.map((name, index) => (
            <li
              key={name}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // mousedown, not click: the input would lose focus (and close the list) first.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(name);
              }}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-2 text-sm text-ink",
                index === active && "bg-tint font-semibold text-ink-heading",
              )}
            >
              {name}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
