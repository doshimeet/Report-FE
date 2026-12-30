import Link from "next/link";
import { useRouter } from "next/router";
import { FilePlus2, MessagesSquare } from "lucide-react";
import { cn } from "cn";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

// The "Workspace" link of a bar without the app's links (the landing page). It opens the chat, where a
// report starts (owner request 2026-12-15). On the canvas the same link is named Chat: the person is
// in the workspace already.
export function ReportGeneratorLink({ className }: { className?: string }) {
  const onCanvas = useRouter().pathname === ROUTES.workspace;
  const Icon = onCanvas ? MessagesSquare : FilePlus2;
  return (
    <Link
      href={ROUTES.chat}
      className={cn(
        "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-button px-4 text-sm font-bold whitespace-nowrap text-ink-heading hover:bg-tint",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
        className
      )}
    >
      <Icon aria-hidden className="size-4 text-primary" />
      {onCanvas ? messages.shell.navChat : messages.shell.navReportGenerator}
    </Link>
  );
}
