import { SOURCES, sourcesBlockingExternal, type RequestFields } from "@/atlas/domain/request";
import { messages } from "@/atlas/platform/messages";

const r = messages.request;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
const LABEL = "text-[0.8125rem] font-semibold text-ink-muted";
const BOX = `size-5 shrink-0 accent-[var(--primary)] ${FOCUS}`;

// Presentational (R-27). J1 step 2: which sources the report may draw on, and whether it is meant
// for external publishing. Native checkboxes in fieldsets, so every control has its label and the
// group its legend (R-22). An internal source with the external flag on is said in text, not colour
// alone (R-20); it does not block the request: the server checks the route.
export function SourcesField({
  idPrefix,
  values,
  onChange,
  error = false,
  legendClassName = LABEL,
}: {
  idPrefix: string;
  values: Pick<RequestFields, "sources" | "externalPublishing">;
  onChange: <K extends "sources" | "externalPublishing">(key: K, value: RequestFields[K]) => void;
  /** No source is on: the group says so. */
  error?: boolean;
  legendClassName?: string;
}) {
  const chosen = values.sources ?? [];
  const blocking = sourcesBlockingExternal(values);
  const hintId = `${idPrefix}-sources-hint`;
  const errorId = `${idPrefix}-sources-error`;
  const blockedId = `${idPrefix}-external-blocked`;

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
        {SOURCES.map((source) => {
          const id = `${idPrefix}-source-${source.id}`;
          return (
            <label key={source.id} htmlFor={id} className="flex min-h-11 items-center gap-3 text-base">
              <input
                id={id}
                type="checkbox"
                checked={chosen.includes(source.id)}
                onChange={(event) => toggle(source.id, event.target.checked)}
                className={BOX}
              />
              <span className="flex-1">{source.label}</span>
              <span className="rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-ink-muted">
                {r.sourceAccess[source.access]}
              </span>
            </label>
          );
        })}
        {error ? (
          <p id={errorId} className="text-sm font-semibold text-error">
            {r.sourcesError}
          </p>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-external`} className="flex min-h-11 items-center gap-3 text-base font-semibold">
          <input
            id={`${idPrefix}-external`}
            type="checkbox"
            checked={values.externalPublishing ?? false}
            onChange={(event) => onChange("externalPublishing", event.target.checked)}
            aria-describedby={blocking.length > 0 ? `${idPrefix}-external-hint ${blockedId}` : `${idPrefix}-external-hint`}
            className={BOX}
          />
          {r.external}
        </label>
        <p id={`${idPrefix}-external-hint`} className="text-[0.8125rem] leading-5 text-ink-muted">
          {r.externalHint}
        </p>
        {blocking.length > 0 ? (
          <p id={blockedId} role="status" className="text-sm font-semibold text-error">
            {r.externalBlocked(blocking.map((s) => s.label).join(", "), blocking.length)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
