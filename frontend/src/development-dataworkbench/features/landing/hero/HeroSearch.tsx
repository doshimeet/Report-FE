import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/router";
import { useId, useState, type FormEvent } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { parkOpenReport } from "@/development-dataworkbench/state/reports-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { Button } from "@/components/ui/button";

import styles from "./hero.module.css";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const m = messages.landing.search;

// The home page search: one large field in the middle of the hero. There is no search service yet,
// so a search starts a new report with the search as its request (the new-report form opens on the
// canvas, filled in). The label is visually hidden but programmatic (R-22); the hint says what
// happens.
export function HeroSearch() {
  const router = useRouter();
  const id = useId();
  const startFromSearch = useRequestStore((state) => state.startFromSearch);
  const [query, setQuery] = useState("");

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = query.trim();
    if (!text) return;
    parkOpenReport();
    startFromSearch(text);
    void router.push(ROUTES.workspace);
  }

  return (
    <form role="search" onSubmit={onSubmit} className={styles.search}>
      <label htmlFor={`${id}-q`} className="sr-only">
        {m.label}
      </label>
      <div className="flex items-center gap-2 rounded-full bg-card p-1.5 ps-5 shadow-sm border border-line focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/40">
        <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <input
          id={`${id}-q`}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={m.placeholder}
          aria-describedby={`${id}-hint`}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-muted"
        />
        <Button type="submit" size="lg" className="h-12 shrink-0 rounded-full px-6 font-bold">
          {m.submit}
          <ArrowRight aria-hidden className="rtl:rotate-180" />
        </Button>
      </div>
      <p id={`${id}-hint`} className="mt-2 text-xs text-ink-muted">
        {m.hint}
      </p>
    </form>
  );
}
