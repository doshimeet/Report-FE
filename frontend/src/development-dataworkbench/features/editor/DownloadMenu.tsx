import { Download, FileCode2, FileText, FileType2, Loader2, Presentation, type LucideIcon } from "lucide-react";
import { cn } from "cn";

import { EXPORT_FORMATS, type ExportFormat } from "@/development-dataworkbench/domain/report-export";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { usePopover } from "./use-popover";

const m = messages.export;
const ICONS: Record<ExportFormat, LucideIcon> = { pdf: FileText, docx: FileType2, pptx: Presentation, html: FileCode2 };

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

// "Download" opens a short menu of formats: PDF, Word and PowerPoint (owner request 2026-12-10,
// overrides R-36 "Export is PDF only"). Locked, like the PDF before it, until a current finalised
// version exists: the button stays focusable with aria-disabled and says why (`lockedHint`).
// While a file is being made the button says so and ignores presses. Presentational (R-27).
export function DownloadMenu({
  canExport,
  lockedHint,
  busy,
  onDownload,
  describedBy,
  label = m.download,
  ariaLabel,
  className,
  align = "end",
}: {
  canExport: boolean;
  lockedHint: string;
  /** The format being made, or null. */
  busy: ExportFormat | null;
  onDownload: (format: ExportFormat) => void;
  describedBy?: string;
  label?: string;
  ariaLabel?: string;
  className?: string;
  align?: "start" | "end";
}) {
  const [ref, menu] = usePopover();
  const locked = !canExport || busy !== null;
  return (
    <div ref={ref} className={cn("relative", className)}>
      <Button
        type="button"
        size="sm"
        data-popover-trigger
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-disabled={locked || undefined}
        aria-describedby={describedBy}
        aria-label={ariaLabel}
        title={canExport ? undefined : lockedHint}
        onClick={() => {
          if (!locked) menu.toggle();
        }}
        // Locked: quieter, but still the theme's colour. In dark mode a faded fill turns grey, so it gets a tint.
        className={cn(
          "w-full",
          FOCUS,
          !canExport && "opacity-60 dark:bg-primary/20 dark:text-primary dark:opacity-100 dark:hover:bg-primary/25",
        )}
      >
        {busy ? <Loader2 aria-hidden className="animate-spin" /> : <Download aria-hidden />}
        {busy ? m.working(m.formats[busy].label) : label}
      </Button>
      {menu.open ? (
        <div
          role="menu"
          aria-label={m.menuLabel}
          className={cn(
            "chrome-reset absolute top-full z-50 mt-2 w-80 rounded-2xl border border-border bg-popover p-1.5 text-start shadow-xl",
            align === "end" ? "end-0" : "start-0"
          )}
        >
          {EXPORT_FORMATS.map((format) => {
            const Icon = ICONS[format];
            return (
              <button
                key={format}
                type="button"
                role="menuitem"
                onClick={() => {
                  menu.setOpen(false);
                  onDownload(format);
                }}
                className={cn("flex w-full items-start gap-3 rounded-button px-3 py-2.5 text-start hover:bg-accent", FOCUS)}
              >
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-bold text-ink-heading">{m.formats[format].label}</span>
                  <span className="text-xs leading-snug text-ink-muted">{m.formats[format].hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
