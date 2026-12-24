import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";

import {
  FINDINGS,
  MAX_SECTIONS,
  REPORT_SECTION_IDS,
  SECTION_ABOUT_MAX,
  SECTION_TITLE_MAX,
  isOwnSection,
  isReportSectionId,
  movedSection,
  ownSectionId,
  withSection,
  withoutSection,
  type ReportSection,
} from "@/development-dataworkbench/domain/report-sections";
import { ROWS } from "@/development-dataworkbench/features/guided/DisclosureRow";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const s = messages.reportSections;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";
const ICON = cn(
  "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-tint-hover hover:text-ink-heading aria-disabled:opacity-35 aria-disabled:hover:bg-transparent pointer-coarse:size-11",
  FOCUS
);

/** What a section is called: its own title, or the usual one. */
export const sectionTitle = ({ id, title }: ReportSection): string =>
  title ?? (id === FINDINGS ? s.findings.title : isReportSectionId(id) ? s.names[id].title : id);

// Presentational (R-27). The structure of a report as a list in reading order: the sections around the widgets,
// which have a fixed row of their own (owner request 2026-12-22). A section is moved and taken out in its row, the
// ones left out are offered under the list, and one of the author's own is named and described in a small form.
export function SectionChooser({
  value,
  onChange,
  widgets,
  heading,
  hint,
}: {
  value: readonly ReportSection[];
  onChange: (next: ReportSection[]) => void;
  /** "3 widgets": what the fixed row holds. */
  widgets: string;
  heading: string;
  hint: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<{ id: string | null; title: string; about: string } | null>(null);
  const [missing, setMissing] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const offered = REPORT_SECTION_IDS.filter((one) => !value.some((section) => section.id === one));
  const full = value.length >= MAX_SECTIONS;

  /** Focus after a change that moved or removed the control that made it (R-21). */
  const focus = (selector: string) =>
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(selector)?.focus());

  const move = (section: ReportSection, direction: "up" | "down") => {
    const next = movedSection(value, section.id, direction);
    onChange(next);
    setAnnouncement(s.moved(sectionTitle(section), next.findIndex((one) => one.id === section.id) + 1, next.length));
    focus(`[data-section-move="${section.id}-${direction}"]`);
  };
  const remove = (section: ReportSection) => {
    onChange(withoutSection(value, section.id));
    setAnnouncement(s.removed(sectionTitle(section)));
    if (form?.id === section.id) setForm(null);
    focus(isOwnSection(section.id) ? "[data-section-own]" : `[data-section-add="${section.id}"]`);
  };
  const add = (section: ReportSection) => {
    onChange(withSection(value, section));
    setAnnouncement(s.added(sectionTitle(section)));
    focus(`[data-section-remove="${section.id}"]`);
  };
  const openForm = (section?: ReportSection) => {
    setMissing(false);
    setForm({ id: section?.id ?? null, title: section?.title ?? "", about: section?.about ?? "" });
    requestAnimationFrame(() => document.getElementById(`${id}-title`)?.focus());
  };
  const closeForm = () => {
    const back = form?.id;
    setForm(null);
    focus(back ? `[data-section-edit="${back}"]` : "[data-section-own]");
  };
  const saveForm = () => {
    if (!form) return;
    const title = form.title.trim();
    if (!title) {
      setMissing(true);
      document.getElementById(`${id}-title`)?.focus();
      return;
    }
    const about = form.about.trim();
    const section: ReportSection = { id: form.id ?? ownSectionId(value), title, ...(about ? { about } : {}) };
    setForm(null);
    if (form.id === null) return add(section);
    onChange(value.map((one) => (one.id === form.id ? section : one)));
    setAnnouncement(s.saved(title));
    focus(`[data-section-edit="${form.id}"]`);
  };
  // The chooser can stand in a form of its own: Enter here adds the section and does not send that form.
  const onFormKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeForm();
    } else if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      saveForm();
    }
  };

  return (
    <section aria-labelledby={`${id}-heading`} className="min-w-0" ref={root}>
      <h2 id={`${id}-heading`} className="text-base font-semibold text-ink-heading">
        {heading}
      </h2>
      <p className="mt-1 mb-3 max-w-[70ch] text-[0.8125rem] leading-5 text-ink-muted">{hint}</p>
      <ol aria-labelledby={`${id}-heading`} className={ROWS}>
        {value.map((section, at) => {
          const title = sectionTitle(section);
          const fixed = section.id === FINDINGS;
          const about = fixed ? widgets : (section.about ?? (isReportSectionId(section.id) ? s.names[section.id].about : s.ownAbout));
          return (
            <li key={section.id} data-section-row={section.id} className={cn("flex min-h-13 min-w-0 items-center gap-2 py-2 ps-4 pe-2", fixed && "bg-surface-2")}>
              <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
                <span className="shrink-0 text-sm font-semibold break-words text-ink-heading sm:max-w-[50%]">{title}</span>
                <span className="min-w-0 text-[0.8125rem] leading-5 break-words text-ink-muted">{about}</span>
              </span>
              {fixed ? null : (
                <span className="flex shrink-0 items-center">
                  {isOwnSection(section.id) ? (
                    <button type="button" data-section-edit={section.id} aria-label={s.edit(title)} title={s.edit(title)} onClick={() => openForm(section)} className={ICON}>
                      <Pencil aria-hidden className="size-4" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-section-move={`${section.id}-up`}
                    aria-label={s.up(title)}
                    title={s.up(title)}
                    aria-disabled={at === 0}
                    onClick={() => at > 0 && move(section, "up")}
                    className={ICON}
                  >
                    <ArrowUp aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    data-section-move={`${section.id}-down`}
                    aria-label={s.down(title)}
                    title={s.down(title)}
                    aria-disabled={at === value.length - 1}
                    onClick={() => at < value.length - 1 && move(section, "down")}
                    className={ICON}
                  >
                    <ArrowDown aria-hidden className="size-4" />
                  </button>
                  <button type="button" data-section-remove={section.id} aria-label={s.remove(title)} title={s.remove(title)} onClick={() => remove(section)} className={cn(ICON, "hover:text-destructive")}>
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {full ? (
        <p className="mt-3 text-[0.8125rem] text-ink-muted">{s.full}</p>
      ) : (
        <div role="group" aria-label={s.addLabel} className="mt-3 flex flex-wrap gap-2">
          {offered.map((one) => (
            <Button
              key={one}
              type="button"
              variant="outline"
              size="sm"
              data-section-add={one}
              aria-label={s.add(s.names[one].title)}
              title={s.names[one].about}
              onClick={() => add({ id: one })}
              className="pointer-coarse:min-h-11"
            >
              <Plus aria-hidden />
              {s.names[one].title}
            </Button>
          ))}
          <Button type="button" variant="outline" size="sm" data-section-own aria-expanded={form !== null && form.id === null} onClick={() => openForm()} className="pointer-coarse:min-h-11">
            <Plus aria-hidden />
            {s.addOwn}
          </Button>
        </div>
      )}

      {form ? (
        <div role="group" aria-label={form.id ? s.editOwn : s.addOwn} onKeyDown={onFormKey} className="mt-3 flex flex-col gap-3 rounded-lg border border-line bg-card p-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-title`} className="text-sm font-semibold text-ink-heading">
              {s.ownTitle}
            </label>
            <Input
              id={`${id}-title`}
              value={form.title}
              maxLength={SECTION_TITLE_MAX}
              placeholder={s.ownTitlePlaceholder}
              aria-required="true"
              aria-invalid={missing}
              aria-describedby={missing ? `${id}-title-error` : undefined}
              onChange={(event) => {
                setForm({ ...form, title: event.target.value });
                setMissing(false);
              }}
            />
            {missing ? (
              <p id={`${id}-title-error`} role="alert" className="text-sm font-semibold text-error">
                {s.ownTitleNeeded}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-about`} className="text-sm font-semibold text-ink-heading">
              {s.ownCovers}
            </label>
            <Textarea
              id={`${id}-about`}
              rows={2}
              value={form.about}
              maxLength={SECTION_ABOUT_MAX}
              placeholder={s.ownCoversPlaceholder}
              onChange={(event) => setForm({ ...form, about: event.target.value })}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={saveForm} className="pointer-coarse:min-h-11">
              {form.id ? s.ownSave : s.ownAdd}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={closeForm} className="pointer-coarse:min-h-11">
              {s.cancel}
            </Button>
          </div>
        </div>
      ) : null}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
