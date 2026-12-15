import Link from "next/link";
import { useRouter } from "next/router";
import { FilePlus2 } from "lucide-react";
import { cn } from "cn";

import { BUILDER_SECTION } from "@/development-dataworkbench/domain/depth";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

// The "Report generator" item of the top navigation (owner request 2026-12-10): it opens the
// canvas in the workspace, so it switches the reading view to In depth on the way (At a glance
// would show the scorecard instead) and asks the In depth page to bring the Report builder section,
// which holds the canvas, into view. Marked as the current page while on the workspace (R-20: the
// underline and aria-current, not colour alone).
export function ReportGeneratorLink({ className, label = messages.shell.navReportGenerator }: { className?: string; label?: string }) {
  const { pathname } = useRouter();
  const setReadingView = useViewStore((state) => state.setReadingView);
  const requestDepthSection = useViewStore((state) => state.requestDepthSection);
  // It opens the Guided or Freeform choice (owner request 2026-12-11), which leads on to the canvas.
  const current = pathname === ROUTES.workspace || pathname === ROUTES.start;
  return (
    <Link
      href={ROUTES.start}
      aria-current={current ? "page" : undefined}
      onClick={() => {
        setReadingView("depth");
        requestDepthSection(BUILDER_SECTION);
      }}
      className={cn(
        "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-bold whitespace-nowrap text-ink-heading hover:bg-tint",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
        current && "underline decoration-primary decoration-2 underline-offset-8",
        className
      )}
    >
      <FilePlus2 aria-hidden className="size-4 text-primary" />
      {label}
    </Link>
  );
}
