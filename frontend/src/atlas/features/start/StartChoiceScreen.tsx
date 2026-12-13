import Link from "next/link";
import {
  ArrowRight,
  MessagesSquare,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { UserAvatar } from "@/atlas/features/auth/UserAvatar";
import { AppBar } from "@/atlas/features/shell/AppBar";
import { ReportGeneratorLink } from "@/atlas/features/shell/ReportGeneratorLink";
import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";

const m = messages.startChoice;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-splash focus-visible:outline-solid";

// The way into the workspace (owner request 2026-12-11): the Workspace link opens this choice.
// Guided asks its questions one step at a time (/guided); Freeform starts from the chat page
// (/chat). Each choice is one link: the whole card is the target, its heading is the link's name
// and its text the description (R-21). A plain link under them goes straight to the canvas, for a
// report already in progress. On the navy band of the guided flow, so the two read as one journey.
// PROPOSED look (R-35).
export function StartChoiceScreen() {
  return (
    <div className="journey-band flex min-h-dvh flex-col">
      <AppBar withNav={false}>
        <nav aria-label={messages.landing.navLabel}>
          <ReportGeneratorLink />
        </nav>
        <UserAvatar onDark />
      </AppBar>
      <main
        id="main"
        className="flex flex-1 items-center justify-center px-4 py-10"
      >
        <div className="flex w-full max-w-4xl flex-col items-center gap-8">
          <div className="text-center">
            <p className="text-xs font-bold tracking-[0.14em] text-splash uppercase">
              {m.eyebrow}
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
              {m.title}
            </h1>
            <p className="mt-3 text-base text-white/80">{m.intro}</p>
          </div>

          <ul className="grid w-full gap-4 sm:grid-cols-2">
            <Choice
              href={ROUTES.guided}
              icon={Sparkles}
              title={m.guided.title}
              body={m.guided.body}
              action={m.guided.action}
              points={m.guided.points}
            />
            <Choice
              href={ROUTES.chat}
              icon={MessagesSquare}
              title={m.freeform.title}
              body={m.freeform.body}
              action={m.freeform.action}
              points={m.freeform.points}
            />
          </ul>

          <Link
            href={ROUTES.workspace}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-semibold text-white/85 underline underline-offset-4 hover:text-white",
              FOCUS,
            )}
          >
            {m.skip}
          </Link>
        </div>
      </main>
    </div>
  );
}

function Choice({
  href,
  icon: Icon,
  title,
  body,
  action,
  points,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  body: string;
  action: string;
  points: readonly string[];
}) {
  return (
    <li className="flex">
      <Link
        href={href}
        className={cn(
          "group flex w-full flex-col gap-4 rounded-3xl bg-card p-6 text-ink shadow-xl transition-transform motion-safe:hover:-translate-y-1",
          FOCUS,
        )}
      >
        <span
          aria-hidden
          className="grid size-12 place-items-center rounded-2xl bg-tint text-ink-heading"
        >
          <Icon className="size-6" />
        </span>
        <span className="flex flex-col gap-1.5">
          <span className="text-xl font-extrabold text-ink-heading">
            {title}
          </span>
          <span className="text-sm text-ink-muted">{body}</span>
        </span>
        <ul className="flex flex-col gap-1.5 text-sm text-ink">
          {points.map((point) => (
            <li key={point} className="flex gap-2">
              <span
                aria-hidden
                className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
              />
              {point}
            </li>
          ))}
        </ul>
        <span className="mt-auto inline-flex items-center gap-1.5 self-start rounded-full bg-chosen px-4 py-2 text-sm font-semibold text-white group-hover:bg-chosen/90">
          {action}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </span>
      </Link>
    </li>
  );
}
