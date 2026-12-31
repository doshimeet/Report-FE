import Image from "next/image";
import Link from "next/link";
import { ChevronDown, Eraser, FilePlus2, Pencil, Settings2 } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ReportGeneratorLink } from "@/development-dataworkbench/features/shell/ReportGeneratorLink";
import { SearchButton } from "@/development-dataworkbench/features/search/SearchButton";
import { ThemeMenu } from "@/development-dataworkbench/features/shell/ThemeMenu";

import { usePopover } from "./use-popover";
import { DownloadMenu } from "./DownloadMenu";
import type { ExportFormat } from "@/development-dataworkbench/domain/report-export";
import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

const m = messages.editorShell;

export const PDF_HINT_ID = "editor-pdf-hint";

// Presentational (R-27). Tier 1 of the editor's top: one 56px header with, on the left, the home link; in the centre the Chat link and the theme menu; on the right the request (a popover with the full
// parameters), the settings, the Download menu and the account menu. Sections of the app are reached from the account menu and the home link.
export function EditorHeader({
  created,
  line,
  details,
  onEditRequest,
  onEditInSteps,
  onClearRequest,
  newReport = false,
  canExport,
  onDownload,
  exportBusy,
  onSettings,
}: {
  /** A report exists: the title shows its request line. Otherwise it invites describing one. */
  created: boolean;
  line: string;
  details: { label: string; value: string }[];
  onEditRequest: () => void;
  /** With the API: Edit the request goes back through the guided steps, filled in. */
  onEditInSteps?: () => void;
  /** Puts the request back to its defaults. */
  onClearRequest: () => void;
  /** The form makes a new report from the request, so the control says so. */
  newReport?: boolean;
  /** The PDF can be exported only from a current finalised version. */
  canExport: boolean;
  onDownload: (format: ExportFormat) => void;
  /** The format being made, or null. */
  exportBusy: ExportFormat | null;
  /** Opens the settings of the report as an application. Left out while there is no report. */
  onSettings?: () => void;
}) {
  const [docRef, doc] = usePopover();
  // Edit first; Clear last, as the least wanted.
  const actions = [
    { label: m.edit, name: onEditInSteps ? m.editInSteps : m.editParams, Icon: Pencil, run: onEditInSteps ?? onEditRequest },
    ...(newReport ? [{ label: m.newReport, name: m.newFromRequest, Icon: FilePlus2, run: onEditRequest }] : []),
    { label: m.clear, name: messages.summary.clear, Icon: Eraser, run: onClearRequest },
  ];
  return (
    <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-card px-3 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        {/* No back arrow beside the logo (owner request 2026-12-20). */}
        <Link
          href={ROUTES.home}
          aria-label={messages.editorShell.homeLabel}
          className={`flex shrink-0 items-center gap-2 rounded-button ${FOCUS}`}
        >
          <Image
            src="/brand/world-bank-globe.png"
            unoptimized
            alt=""
            width={32}
            height={32}
            priority
            className="size-8 rounded-lg border border-sky-line bg-white object-contain p-0.5"
          />
          <span className="hidden text-sm font-extrabold tracking-[-0.01em] text-ink-heading xl:inline">
            {messages.app.name}
          </span>
        </Link>
      </div>

      {/* The workspace navigation: the way back to the chat and the colour theme (owner request 2026-12-10;
          the lens switch and the At a glance / In depth switch are out for now). Below 1280px the
          bar is too full for it. */}
      <nav aria-label={messages.landing.navLabel} className="hidden shrink-0 items-center gap-2 xl:flex">
        <ReportGeneratorLink />
        <span aria-hidden className="h-5 w-px bg-line" />
        <ThemeMenu />
      </nav>

      <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-2.5">
        <SearchButton />
        {/* The request of the report, on the right of the bar (owner request 2026-12-29). */}
        <div ref={docRef} className="relative min-w-0">
          <button
            type="button"
            data-popover-trigger
            aria-haspopup="dialog"
            aria-expanded={doc.open}
            aria-label={`${messages.summary.request}: ${created ? line : messages.editorShell.untitled}`}
            onClick={created ? doc.toggle : onEditRequest}
            className={`flex w-full max-w-[9rem] items-center gap-1.5 rounded-button px-2.5 py-1.5 text-start hover:bg-accent sm:max-w-xs ${FOCUS}`}
          >
            <span className="truncate text-xs font-medium text-ink-heading sm:text-sm">
              {created ? line : messages.editorShell.untitled}
            </span>
            {created ? <ChevronDown aria-hidden className="size-3.5 shrink-0 text-ink-muted" /> : null}
          </button>
          {doc.open && created ? (
            <div
              role="dialog"
              aria-label={messages.editorShell.paramsTitle}
              className="chrome-reset absolute end-0 top-full z-50 mt-2 w-72 rounded-md border border-border bg-popover p-3 text-start text-xs shadow-xl"
            >
              <div className="mb-2.5 flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-sm font-semibold text-ink-heading">{messages.editorShell.paramsTitle}</span>
                <span className="rounded-button bg-tint px-2 py-0.5 text-[11px] font-medium text-ink-heading">
                  {messages.editorShell.activeRequest}
                </span>
              </div>
              <dl className="space-y-2">
                {details.map((item) => (
                  <div key={item.label} className="flex justify-between gap-4">
                    <dt className="shrink-0 text-ink-muted">{item.label}</dt>
                    <dd className="text-end font-medium break-words text-ink">
                      {item.value || messages.summary.notSet}
                    </dd>
                  </div>
                ))}
              </dl>
              {/* Small buttons in one row, an icon and a word each (owner request 2026-12-29). The full wording is their name. */}
              <div className="mt-3 flex items-center gap-1 border-t border-border pt-2.5">
                {actions.map(({ label, name, Icon, run }) => (
                  <button
                    key={label}
                    type="button"
                    aria-label={name}
                    title={name}
                    onClick={() => {
                      doc.setOpen(false);
                      run();
                    }}
                    className={`inline-flex h-7 items-center gap-1 rounded-button px-2 text-xs font-medium whitespace-nowrap text-ink hover:bg-accent pointer-coarse:h-11 ${FOCUS}`}
                  >
                    <Icon aria-hidden className="size-3.5 shrink-0 text-ink-muted" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        {onSettings ? (
          <button
            type="button"
            aria-label={messages.appSettings.open}
            title={messages.appSettings.open}
            aria-haspopup="dialog"
            onClick={onSettings}
            className={`inline-flex size-9 shrink-0 items-center justify-center rounded-button text-ink-muted hover:bg-tint hover:text-primary pointer-coarse:size-11 ${FOCUS}`}
          >
            <Settings2 aria-hidden className="size-[18px]" />
          </button>
        ) : null}
        <DownloadMenu
          canExport={canExport}
          lockedHint={messages.print.needsFinal}
          busy={exportBusy}
          onDownload={onDownload}
          describedBy={PDF_HINT_ID}
        />
        {/* Below 1280px the centre is left out, so the theme menu sits here. */}
        <div className="xl:hidden">
          <ThemeMenu />
        </div>
        <UserAvatar />
      </div>
    </header>
  );
}
