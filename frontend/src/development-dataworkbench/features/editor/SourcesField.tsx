import { SOURCES, type RequestFields } from "@/development-dataworkbench/domain/request";
import { messages } from "@/development-dataworkbench/platform/messages";

const r = messages.request;

const LABEL = "text-[0.8125rem] font-semibold text-ink-muted";
// Each source is as wide as its name, side by side (owner request 2026-12-12: not full-width rows). One
// that is on is filled, with no tick. The native
// checkbox stays underneath for the keyboard and the state.
const ROW =
  "inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-button border px-3 py-1 text-[0.8125rem] pointer-coarse:min-h-11 transition-colors " +
  "peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring";
const rowLook = (on: boolean) =>
  `${ROW} ${on ? "border-chosen bg-chosen font-semibold text-white" : "border-line-strong/60 bg-card hover:bg-tint-hover"}`;

// Presentational (R-27). J1 step 2: which sources the report may draw on. Data360 is the only one for now,
// and a report is not marked for external publishing (owner request 2026-12-23). Native checkboxes in a
// fieldset, so every control has its label and the group its legend (R-22).
export function SourcesField({
  idPrefix,
  values,
  onChange,
  error = false,
  legendClassName = LABEL,
}: {
  idPrefix: string;
  values: Pick<RequestFields, "sources">;
  onChange: (key: "sources", value: string[]) => void;
  /** No source is on: the group says so. */
  error?: boolean;
  legendClassName?: string;
}) {
  const chosen = values.sources ?? [];
  const hintId = `${idPrefix}-sources-hint`;
  const errorId = `${idPrefix}-sources-error`;

  function toggle(id: string, on: boolean) {
    onChange("sources", on ? [...chosen, id] : chosen.filter((s) => s !== id));
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset
        className="flex min-w-0 flex-col gap-2"
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
      >
        <legend className={`mb-1 ${legendClassName}`}>{r.sources}</legend>
        <p id={hintId} className="text-[0.8125rem] leading-5 text-ink-muted">
          {r.sourcesHint}
        </p>
        <div className="flex flex-wrap gap-2">
        {SOURCES.map((source) => {
          const id = `${idPrefix}-source-${source.id}`;
          return (
            <label key={source.id} htmlFor={id} className="relative inline-flex w-fit">
              <input
                id={id}
                type="checkbox"
                checked={chosen.includes(source.id)}
                onChange={(event) => toggle(source.id, event.target.checked)}
                className="peer sr-only"
              />
              <span className={rowLook(chosen.includes(source.id))}>
                {source.label}
                <span
                  className={`rounded-[4px] border px-1.5 text-[0.6875rem] font-semibold ${chosen.includes(source.id) ? "border-white/60" : "border-line text-ink-muted"}`}
                >
                  {r.sourceAccess[source.access]}
                </span>
              </span>
            </label>
          );
        })}
        </div>
        {error ? (
          <p id={errorId} className="text-sm font-semibold text-error">
            {r.sourcesError}
          </p>
        ) : null}
      </fieldset>
    </div>
  );
}
