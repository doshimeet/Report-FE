import { useId, useState } from "react";

import { pathOf } from "@/development-dataworkbench/domain/page-paths";
import { messages } from "@/development-dataworkbench/platform/messages";

import { PROP_FIELD } from "./property-ui";

const m = messages.pageAddress;

// Presentational (R-27). The address of the selected page in the product the report is published in (owner request
// 2026-12-24). It is kept on Enter or when the field is left; what cannot be in an address is taken out of it.
export function PageAddress({
  path,
  others,
  locked,
  onChange,
}: {
  /** Null for a blank page, which has no address of its own yet. */
  path: string | null;
  /** The addresses of the other pages, with their numbers. */
  others: { number: number; path: string }[];
  locked: boolean;
  /** Resolves to what went wrong, or null. */
  onChange: (path: string) => Promise<string | null>;
}) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const keep = async () => {
    if (typed === null || busy) return;
    const next = pathOf(typed);
    if (next === null) return setError(m.invalid);
    const same = others.find((page) => page.path === next);
    if (same) return setError(m.taken(same.number));
    setError(null);
    if (next === path) return setTyped(null);
    setBusy(true);
    const failed = await onChange(next);
    setBusy(false);
    if (failed) return setError(failed);
    setTyped(null);
    setSaved(m.saved(next));
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-ink-muted">
        {m.label}
      </label>
      <div className="relative">
        <span aria-hidden className="absolute inset-y-0 start-3 flex items-center text-sm text-ink-muted">
          /
        </span>
        <input
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={79}
          disabled={locked || path === null}
          readOnly={busy}
          value={typed ?? path?.slice(1) ?? ""}
          aria-invalid={error !== null}
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            setTyped(event.target.value);
            setError(null);
            setSaved("");
          }}
          onBlur={() => void keep()}
          onKeyDown={(event) => {
            if (event.key === "Enter") void keep();
            if (event.key === "Escape" && typed !== null) {
              event.stopPropagation();
              setTyped(null);
              setError(null);
            }
          }}
          className={`${PROP_FIELD} ps-6`}
        />
      </div>
      <p id={`${id}-hint`} className={`text-[0.8125rem] ${error ? "text-error" : "text-ink-muted"}`}>
        {error ?? (path === null ? m.blank : m.hint)}
      </p>
      <p role="status" className="sr-only">
        {error ?? saved}
      </p>
    </div>
  );
}
