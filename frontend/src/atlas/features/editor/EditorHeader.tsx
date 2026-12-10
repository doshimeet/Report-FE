import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  Download,
  FileText,
  Files,
  LayoutGrid,
  BookOpenText,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { LAYOUT_MODES, isLayoutMode, type LayoutMode } from "@/atlas/domain/layout";
import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { JourneyView } from "@/atlas/domain/journey";

import { usePopover } from "./use-popover";
import { UserAvatar } from "@/atlas/features/auth/UserAvatar";
import { ROUTES } from "@/atlas/platform/routes";

const MODE_ICONS: Record<LayoutMode, LucideIcon> = {
  freeform: LayoutGrid,
  single: FileText,
  multi: Files,
};

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

export const PDF_HINT_ID = "editor-pdf-hint";

// Presentational (R-27). Tier 1 of the editor's top: one 56px header with, on the left, the way back
// to the reports list, the home link and the request as the document title (a popover with the full
// parameters); in the centre the layout mode as a pill switcher; on the right the PDF button and the
// account menu. Sections of the app are reached from the account menu and the home link.
export function EditorHeader({
  created,
  line,
  details,
  onEditRequest,
  newReport = false,
  mode,
  onModeChange,
  canExport,
  onDownload,
  readingView,
  onReadingViewChange,
}: {
  /** A report exists: the title shows its request line. Otherwise it invites describing one. */
  created: boolean;
  line: string;
  details: { label: string; value: string }[];
  onEditRequest: () => void;
  /** The form makes a new report from the request, so the control says so. */
  newReport?: boolean;
  mode: LayoutMode;
  onModeChange: (mode: LayoutMode) => void;
  /** The PDF can be exported only from a current finalised version. */
  canExport: boolean;
  onDownload: () => void;
  readingView: JourneyView;
  onReadingViewChange: (view: JourneyView) => void;
}) {
  const [docRef, doc] = usePopover();
  return (
    <header className="chrome-navy z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b-2 border-splash bg-card px-3 sm:px-5">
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
            src="/brand/world-bank-group-logo.png"
            alt=""
            width={32}
            height={32}
            priority
            className="size-8 rounded-full bg-white object-contain p-0.5"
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
              <div className="mt-3 flex justify-end border-t border-border pt-2.5">
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() => {
                    doc.setOpen(false);
                    onEditRequest();
                  }}
                  className={FOCUS}
                >
                  {newReport ? messages.editorShell.newFromRequest : messages.editorShell.editParams} →
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* The layout mode as a pill switcher; below 1024px the sub-bar has a select instead. */}
      <ToggleGroup
        type="single"
        spacing={0}
        value={mode}
        aria-label={messages.layout.groupLabel}
        // An empty value (clicking the active item) must not deselect: ignore it.
        onValueChange={(value) => {
          if (isLayoutMode(value)) onModeChange(value);
        }}
        className="hidden shrink-0 items-center rounded-full bg-page p-1 lg:flex"
      >
        {LAYOUT_MODES.map((item) => {
          const Icon = MODE_ICONS[item];
          return (
            <ToggleGroupItem
              key={item}
              value={item}
              className={`h-auto gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-transparent hover:text-ink data-[state=on]:bg-white data-[state=on]:font-bold data-[state=on]:text-navy data-[state=on]:shadow-sm ${FOCUS}`}
            >
              <Icon aria-hidden className="size-3.5" />
              {messages.layout.modes[item]}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>

      <div className="flex flex-1 shrink-0 items-center justify-end gap-2 sm:gap-2.5">
        {/* At a glance (headlines only) or In depth: the view chosen at the end of the journey. */}
        <ToggleGroup
          type="single"
          spacing={0}
          value={readingView}
          aria-label={messages.readingView.groupLabel}
          onValueChange={(value) => {
            if (value === "glance" || value === "depth")
              onReadingViewChange(value);
          }}
          className="hidden shrink-0 items-center rounded-full bg-page p-1 md:flex"
        >
          {(["glance", "depth"] as const).map((item) => {
            const Icon = item === "glance" ? Zap : BookOpenText;
            return (
              <ToggleGroupItem
                key={item}
                value={item}
                className={`h-auto gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-transparent hover:text-ink data-[state=on]:bg-white data-[state=on]:font-bold data-[state=on]:text-navy data-[state=on]:shadow-sm ${FOCUS}`}
              >
                <Icon aria-hidden className="size-3.5" />
                {messages.readingView[item]}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
        <Button
          type="button"
          size="sm"
          aria-disabled={!canExport}
          aria-describedby={PDF_HINT_ID}
          title={canExport ? messages.print.hint : messages.print.needsFinal}
          className={`${FOCUS} ${canExport ? "" : "opacity-60"}`}
          onClick={() => {
            if (canExport) onDownload();
          }}
        >
          <Download aria-hidden />
          {messages.print.download}
        </Button>
        <UserAvatar />
      </div>
    </header>
  );
}
