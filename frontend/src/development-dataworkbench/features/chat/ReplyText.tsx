import { Fragment, type ReactNode } from "react";

// Presentational (R-27). An assistant reply as text: paragraphs, numbered steps and **bold**, the
// three marks a plan uses. Anything else shows as typed; nothing is ever set as HTML (R-25). While a
// reply streams, a bold mark that has not been closed yet is left out.
function inline(text: string): ReactNode[] {
  return text.split("**").map((part, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-bold text-ink-heading">
        {part}
      </strong>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    )
  );
}

const STEP = /^\d+\.\s+/;

export function ReplyText({ text }: { text: string }) {
  const blocks: { steps: boolean; lines: string[] }[] = [];
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    const steps = STEP.test(line);
    const last = blocks.at(-1);
    if (steps && last?.steps) last.lines.push(line);
    else blocks.push({ steps, lines: [line] });
  }
  return (
    <div className="flex flex-col gap-3 leading-relaxed break-words">
      {blocks.map((block, index) =>
        block.steps ? (
          <ol key={index} className="flex list-decimal flex-col gap-2 ps-6 marker:font-semibold marker:text-ink-muted">
            {block.lines.map((line, n) => (
              <li key={n} className="ps-1">
                {inline(line.replace(STEP, ""))}
              </li>
            ))}
          </ol>
        ) : (
          <p key={index}>{inline(block.lines[0])}</p>
        )
      )}
    </div>
  );
}
