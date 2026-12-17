import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Braces, ChevronDown } from "lucide-react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { ReportGeneratorLink } from "@/development-dataworkbench/features/shell/ReportGeneratorLink";
import { ThemeMenu } from "@/development-dataworkbench/features/shell/ThemeMenu";

import { usePopover } from "./use-popover";
import { DownloadMenu } from "./DownloadMenu";
import type { ExportFormat } from "@/development-dataworkbench/domain/report-export";
import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

export const PDF_HINT_ID = "editor-pdf-hint";

// Presentational (R-27). Tier 1 of the editor's top: one 56px header with, on the left, the way back
// to the reports list, the home link and the request as the document title (a popover with the full
// parameters); in the centre the Workspace link and the theme menu; on the right the Download menu and the
// account menu. Sections of the app are reached from the account menu and the home link.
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
  onToggleDevMode,
  devMode = false,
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
  /** Turns Dev mode on or off. The report JSON is there only while it is on. */
  onToggleDevMode?: () => void;
  devMode?: boolean;
}) {
  const [docRef, doc] = usePopover();
  return (
    <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-card px-3 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <Link
          href={ROUTES.reports}
          aria-label={messages.editorShell.backToReports}
          title={messages.editorShell.backToReports}
          className={`rounded-full p-1.5 text-ink-muted hover:bg-accent hover:text-ink ${FOCUS}`}
        >
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
        <Link
          href={ROUTES.home}
          aria-label={messages.editorShell.homeLabel}
          className={`flex shrink-0 items-center gap-2 rounded-lg ${FOCUS}`}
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
        <div aria-hidden className="hidden h-4 w-px bg-border sm:block" />

        <div ref={docRef} className="relative min-w-0">
          <button
            type="button"
            data-popover-trigger
            aria-haspopup="dialog"
            aria-expanded={doc.open}
            aria-label={`${messages.summary.request}: ${created ? line : messages.editorShell.untitled}`}
            onClick={created ? doc.toggle : onEditRequest}
            className={`flex w-full max-w-[12rem] items-center gap-1.5 rounded-full px-3 py-1.5 text-start hover:bg-accent sm:max-w-xs md:max-w-md ${FOCUS}`}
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
              className="chrome-reset absolute start-0 top-full z-50 mt-2 w-80 rounded-2xl border border-border bg-popover p-4 text-xs shadow-xl"
            >
              <div className="mb-2.5 flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-sm font-semibold text-ink-heading">{messages.editorShell.paramsTitle}</span>
                <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-medium text-ink-heading">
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
              {/* One button a row, full width, so a long label wraps inside its button (owner request
                  2026-12-14). Edit first; Clear last, as the least wanted. */}
              <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    doc.setOpen(false);
                    (onEditInSteps ?? onEditRequest)();
                  }}
                  className={`h-auto min-h-8 w-full justify-start py-1.5 text-start whitespace-normal ${FOCUS}`}
                >
                  {onEditInSteps ? messages.editorShell.editInSteps : messages.editorShell.editParams}
                </Button>
                {newReport ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      doc.setOpen(false);
                      onEditRequest();
                    }}
                    className={`h-auto min-h-8 w-full justify-start py-1.5 text-start whitespace-normal ${FOCUS}`}
                  >
                    {messages.editorShell.newFromRequest}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    doc.setOpen(false);
                    onClearRequest();
                  }}
                  className={`h-auto min-h-8 w-full justify-start py-1.5 text-start whitespace-normal ${FOCUS}`}
                >
                  {messages.summary.clear}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* The workspace navigation: the way back to the chat and the colour theme (owner request 2026-12-10;
          the lens switch and the At a glance / In depth switch are out for now). Below 1280px the
          bar is too full for it. */}
      <nav aria-label={messages.landing.navLabel} className="hidden shrink-0 items-center gap-2 xl:flex">
        <ReportGeneratorLink />
        <span aria-hidden className="h-5 w-px bg-line" />
        <ThemeMenu />
      </nav>

      <div className="flex flex-1 shrink-0 items-center justify-end gap-2 sm:gap-2.5">
        {onToggleDevMode ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={messages.uiTree.openLabel}
            title={messages.uiTree.openLabel}
            aria-pressed={devMode}
            onClick={onToggleDevMode}
            // On the navy bar: transparent with the bar's line and hover tint (the outline variant's
            // light fill would put white text on near-white).
            className={`border-border bg-transparent text-ink hover:bg-accent hover:text-ink aria-pressed:border-primary aria-pressed:bg-tint aria-pressed:text-ink ${FOCUS}`}
          >
            <Braces aria-hidden />
            <span className="hidden sm:inline">{messages.uiTree.open}</span>
          </Button>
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
