import { useId, useRef, useState, type ReactNode } from "react";
import { Copy, Download } from "lucide-react";
import { TerminalWindowIcon } from "@phosphor-icons/react/dist/csr/TerminalWindow";

import {
  DATA_MODES,
  type AppSettings,
  type SettledSettings,
} from "@/development-dataworkbench/domain/app-settings";
import { THEMES, THEME_MODES } from "@/development-dataworkbench/domain/theme";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

import { PROP_FIELD, Segmented } from "./property-ui";

const m = messages.appSettings;

export interface StartPage {
  id: string;
  number: number;
  path: string;
}

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  const text = "text-sm font-medium text-ink";
  return (
    <div className="grid items-center gap-x-4 gap-y-1.5 sm:grid-cols-[8rem_minmax(0,1fr)]">
      {htmlFor ? (
        <label htmlFor={htmlFor} className={text}>
          {label}
        </label>
      ) : (
        <span className={text}>{label}</span>
      )}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

interface FormProps {
  chosen: AppSettings;
  settled: SettledSettings;
  pages: StartPage[];
  locked: boolean;
  /** Shows a theme on the canvas while it is only tried. */
  onTryTheme: (theme: SettledSettings["theme"]) => void;
  onSave: (next: AppSettings) => Promise<string | null>;
  /** Shows the JSON in Dev mode, beside the canvas. */
  onView: () => void;
  onCopy: () => Promise<string>;
  onDownload: () => string;
  onClose: () => void;
}

function SettingsForm({ chosen, settled, pages, locked, onTryTheme, onSave, onView, onCopy, onDownload, onClose }: FormProps) {
  const startId = useId();
  const [draft, setDraft] = useState(chosen);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const theme = draft.theme ?? settled.theme;
  const data = draft.data ?? "fixed";
  const change = (next: AppSettings) => setDraft((now) => ({ ...now, ...next }));
  const tryTheme = (next: SettledSettings["theme"]) => {
    change({ theme: next });
    onTryTheme(next);
  };
  // Going to the JSON closes these settings, so a change that is not saved is not lost on the way.
  const view = () => {
    if (JSON.stringify(draft) !== JSON.stringify(chosen)) {
      setNote(m.viewUnsaved);
      return;
    }
    onClose();
    onView();
  };
  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const failed = await onSave(draft);
    setSaving(false);
    if (failed) setError(failed);
    else onClose();
  };
  return (
    <>
      <div className="-mx-6 grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-6 pb-1">
        {locked ? <p className="text-sm text-ink-muted">{m.locked}</p> : null}
        <Row label={m.theme}>
          <Segmented
            label={m.theme}
            disabled={locked}
            options={THEMES.map((value) => ({ value, label: m.themes[value] }))}
            value={theme.name}
            onChange={(name) => tryTheme({ ...theme, name })}
          />
        </Row>
        <Row label={m.mode}>
          <Segmented
            label={m.mode}
            disabled={locked}
            options={THEME_MODES.map((value) => ({ value, label: m.modes[value] }))}
            value={theme.mode}
            onChange={(mode) => tryTheme({ ...theme, mode })}
          />
        </Row>
        <Row label={m.startPage} htmlFor={startId}>
          <select
            id={startId}
            disabled={locked}
            // A page that was deleted since is no choice any more.
            value={pages.some((page) => page.id === draft.start_page) ? (draft.start_page ?? "") : ""}
            onChange={(event) => change({ start_page: event.target.value || null })}
            className={PROP_FIELD}
          >
            <option value="">{m.firstPage}</option>
            {pages.map((page) => (
              <option key={page.id} value={page.id}>
                {m.startOption(page.number, page.path)}
              </option>
            ))}
          </select>
        </Row>
        <Row label={m.data}>
          <Segmented
            label={m.data}
            disabled={locked}
            options={DATA_MODES.map((value) => ({ value, label: m.dataModes[value] }))}
            value={data}
            onChange={(next) => change({ data: next })}
          />
          <p className="mt-1.5 text-[0.8125rem] text-ink-muted">{m.dataHints[data]}</p>
        </Row>
        <Row label={m.language}>
          <p className="text-sm text-ink">{m.languages[settled.language]}</p>
        </Row>
        <Row label={m.sources}>
          <p className="text-sm text-ink">{settled.sources.map((source) => source.name).join(", ")}</p>
        </Row>
        <section className="mt-1 border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-ink-heading">{m.json}</h3>
          <p className="mt-0.5 text-[0.8125rem] text-ink-muted">{m.jsonHint}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={view}>
              <TerminalWindowIcon aria-hidden weight="duotone" />
              {m.view}
            </Button>
            <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={() => void onCopy().then(setNote)}>
              <Copy aria-hidden />
              {m.copy}
            </Button>
            <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={() => setNote(onDownload())}>
              <Download aria-hidden />
              {m.download}
            </Button>
            <p role="status" className="text-[0.8125rem] text-ink-muted">
              {note}
            </p>
          </div>
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <p role="alert" className="me-auto text-[0.8125rem] text-error">
          {error}
        </p>
        <Button type="button" variant="ghost" onClick={onClose}>
          {m.cancel}
        </Button>
        {locked ? null : (
          <Button type="button" aria-disabled={saving} className="aria-disabled:opacity-50" onClick={() => void save()}>
            {saving ? m.saving : m.save}
          </Button>
        )}
      </div>
    </>
  );
}

// Presentational (R-27). The settings of the report as an application of its own (owner request 2026-12-24), and its
// whole JSON to take into another product. Radix gives the focus trap and Escape (R-21).
export function AppSettingsSheet({ open, onOpenChange, ...form }: { open: boolean; onOpenChange: (open: boolean) => void } & Omit<FormProps, "onClose">) {
  const opener = useRef<HTMLElement | null>(null);
  const hintId = useId();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        // At the side, with the pages in full view: a theme is seen on them as it is chosen.
        side="end"
        overlayClassName="bg-transparent"
        aria-describedby={hintId}
        className="flex w-[min(28rem,calc(100vw-1rem))] flex-col gap-4 border-s border-line p-6 shadow-lg"
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current?.isConnected) opener.current.focus();
        }}
      >
        <div>
          <SheetTitle className="pe-8 text-2xl leading-8 font-bold">{m.title}</SheetTitle>
          <p id={hintId} className="mt-1 text-sm text-ink-muted">
            {m.hint}
          </p>
        </div>
        <SettingsForm {...form} onClose={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}
