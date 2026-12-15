import Link from "next/link";
import {
  ArrowRight,
  MessagesSquare,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { UserAvatar } from "@/development-dataworkbench/features/auth/UserAvatar";
import { AppShell } from "@/development-dataworkbench/features/shell/AppShell";
import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const m = messages.startChoice;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus focus-visible:outline-solid";

// The way into the workspace (owner request 2026-12-11): the Workspace link opens this choice.
// Guided asks its questions one step at a time (/guided); Freeform starts from the chat page
// (/chat). Each choice is one link: the whole card is the target, its heading is the link's name
// and its text the description (R-21). A plain link under them goes straight to the canvas, for a
// report already in progress. In the app's frame, like the guided flow (it was the navy band until 2026-12-14).
// PROPOSED look (R-35).
export function StartChoiceScreen() {
  return (
    // No sidebar on the start choice (owner request 2026-12-14): only the two ways in.
    <AppShell bar={<UserAvatar />} sidebar={false}>
      <main
        id="main"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-10"
      >
        <div className="m-auto flex w-full max-w-4xl flex-col items-center gap-8">
          <div className="text-center">
            <p className="text-xs font-bold tracking-[0.14em] text-primary uppercase">
              {m.eyebrow}
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.02em] text-ink-heading sm:text-4xl">
              {m.title}
            </h1>
            <p className="mt-3 text-base text-ink-muted">{m.intro}</p>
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
              "rounded-full px-3 py-1.5 text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover",
              FOCUS,
            )}
          >
            {m.skip}
          </Link>
        </div>
      </main>
    </AppShell>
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
          "group flex w-full flex-col gap-4 rounded-3xl border border-line bg-card p-6 text-ink shadow-[0_16px_40px_-16px_color-mix(in_srgb,var(--navy)_25%,transparent)] transition-transform hover:border-primary/40 motion-safe:hover:-translate-y-1",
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
