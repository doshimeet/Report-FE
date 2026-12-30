import type { CSSProperties } from "react";

import { PAGE_HEADER_HEIGHT, PAGE_PADDING } from "@/development-dataworkbench/domain/layout";
import type { ExportDocument } from "@/development-dataworkbench/domain/report-export";
import { messages } from "@/development-dataworkbench/platform/messages";

import { PageEdge } from "./PageEdge";

const m = messages.export;

// The PDF's front matter and page chrome (owner request 2026-12-10), the same structure as the Word
// file: a cover page and a contents page. The header and footer of every page are in PageEdge. Drawn only in the off-screen print copy, which is
// aria-hidden, so these are presentational (R-27). PROPOSED (R-35): sizes, the blue cover band (owner request 2026-12-13).

type Size = { width: number; height: number };

function sheetStyle(size: Size): CSSProperties {
  return { position: "relative", inlineSize: size.width, blockSize: size.height, overflow: "hidden" };
}

export function PrintCover({ doc, size }: { doc: ExportDocument; size: Size }) {
  return (
    <section data-print-page style={sheetStyle(size)} className="flex flex-col bg-card">
      <div className="flex flex-[0_0_58%] flex-col justify-between bg-cover p-16 text-white">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- print copy, no optimisation */}
          <img src="/brand/world-bank-globe.png" alt="" width={56} height={56} />
          <span className="text-xl font-bold">{doc.brand}</span>
        </div>
        <div className="flex flex-col gap-5">
          <span aria-hidden className="h-1.5 w-24 rounded-full bg-splash" />
          <h1 className="text-5xl leading-[1.1] font-extrabold tracking-[-0.02em]">{doc.title}</h1>
          {doc.subtitle ? <p className="text-2xl text-white/80">{doc.subtitle}</p> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-between p-16">
        <dl className="grid grid-cols-2 gap-x-10 gap-y-6">
          {doc.facts.map((fact) => (
            <div key={fact.label} className="flex flex-col gap-1">
              <dt className="text-sm font-semibold tracking-[0.08em] text-ink-muted uppercase">{fact.label}</dt>
              <dd className="text-xl font-bold text-ink-heading">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {doc.hasSample ? <p className="text-base text-ink-muted">{m.sampleNote}</p> : null}
      </div>
    </section>
  );
}

export function PrintContents({ doc, size }: { doc: ExportDocument; size: Size }) {
  return (
    <section data-print-page style={sheetStyle(size)} className="bg-card">
      <PageEdge place="header" edges={doc.edges} page={2} pages={doc.totalPages} />
      <div
        style={{ paddingInline: PAGE_PADDING * 2, paddingBlockStart: PAGE_PADDING + PAGE_HEADER_HEIGHT + 24 }}
        className="flex flex-col gap-8"
      >
        <h1 className="text-4xl font-extrabold tracking-[-0.02em] text-ink-heading">{m.contents}</h1>
        {doc.pages.every((page) => page.items.length === 0) ? (
          <p className="text-lg text-ink-muted">{m.emptyReport}</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {doc.pages.flatMap((page) =>
              page.items.map((item) => (
                <li key={item.id} data-contents-page={page.number} className="flex items-baseline gap-3 text-lg text-ink">
                  <span className="min-w-0">{item.title}</span>
                  <span aria-hidden className="flex-1 border-b-2 border-dotted border-line-strong" />
                  <span className="font-semibold tabular-nums text-ink-heading">{page.number}</span>
                </li>
              ))
            )}
          </ol>
        )}
      </div>
      <PageEdge place="footer" edges={doc.edges} page={2} pages={doc.totalPages} />
    </section>
  );
}
