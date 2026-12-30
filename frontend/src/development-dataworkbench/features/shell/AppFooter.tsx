import { messages } from "@/development-dataworkbench/platform/messages";

// The foot of a screen: where the data come from and on what terms (owner request 2026-12-29). `note` is an optional second line, used
// for the sample-data statement (R-37).
export function AppFooter({ note }: { note?: string }) {
  return (
    <footer className="shrink-0 border-t border-line bg-page px-4 py-3 text-[0.8125rem] leading-5 text-ink-muted md:px-8 xl:px-10">
      <p>{messages.shell.dataNote}</p>
      {note ? <p className="mt-1">{note}</p> : null}
    </footer>
  );
}
