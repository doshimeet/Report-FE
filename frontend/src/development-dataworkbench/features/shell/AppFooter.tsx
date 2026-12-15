import { messages } from "@/development-dataworkbench/platform/messages";

// Footer disclaimer on every screen (design.md section 8). `note` is an optional second line, used
// for the sample-data statement (R-37).
export function AppFooter({ note }: { note?: string }) {
  return (
    <footer className="shrink-0 border-t border-line bg-page px-4 py-3 text-[0.8125rem] leading-5 text-ink-muted md:px-8 xl:px-10">
      <p>{messages.shell.disclaimer}</p>
      {note ? <p className="mt-1">{note}</p> : null}
    </footer>
  );
}
