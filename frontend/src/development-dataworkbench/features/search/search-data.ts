import { useEffect, useState } from "react";

import { isLive, listReports, resolveEconomyNames, resolveIndicatorNames } from "@/development-dataworkbench/services";
import type { EconomyMatch, IndicatorMatch } from "@/development-dataworkbench/services/types";
import { LIVE } from "@/development-dataworkbench/live/mode";
import { useReportList } from "@/development-dataworkbench/state/reports-store";


export interface FoundReport {
  id: string;
  title: string;
  /** Null for a report kept in this browser only, which is in the list because it is open now. */
  updatedAt: number | null;
}

// The list as it was read last, shown at once while it is read again.
let before: FoundReport[] = [];

/** Every report of the person: the API's, or the ones of this session in the demo. */
export function useReports() {
  const local = useReportList();
  const [items, setItems] = useState(before);
  const [state, setState] = useState<"loading" | "ready" | "failed">(LIVE ? "loading" : "ready");
  useEffect(() => {
    if (!LIVE) return;
    let current = true;
    void (async () => {
      try {
        const all: FoundReport[] = [];
        let cursor: string | null | undefined;
        do {
          const page = await listReports(cursor ?? undefined);
          all.push(...page.items.map(({ id, title, updatedAt }) => ({ id, title, updatedAt: Date.parse(updatedAt) })));
          cursor = page.nextCursor;
        } while (cursor && current);
        if (!current) return;
        before = all;
        setItems(all);
        setState("ready");
      } catch {
        if (current) setState("failed");
      }
    })();
    return () => {
      current = false;
    };
  }, []);
  return { state, items: LIVE ? items : local.map(({ id, title }) => ({ id, title, updatedAt: null })) };
}

export const DATA_LIVE = isLive("intake");
// PROPOSED (R-35): the source is asked once the person stops typing for this long.
const WAIT_MS = 250;
const LEAST_LETTERS = 2;
const MOST_LETTERS = 100;

interface DataFound {
  query: string;
  indicators: IndicatorMatch[];
  economies: EconomyMatch[];
  failed: boolean;
}

/** The indicators and economies the data source knows by these words. */
export function useDataMatches(typed: string) {
  const query = typed.trim().slice(0, MOST_LETTERS);
  const asks = DATA_LIVE && query.length >= LEAST_LETTERS;
  const [found, setFound] = useState<DataFound | null>(null);
  useEffect(() => {
    if (!asks) return;
    let current = true;
    const timer = setTimeout(async () => {
      const [indicators, economies] = await Promise.allSettled([resolveIndicatorNames(query), resolveEconomyNames(query)]);
      if (!current) return;
      setFound({
        query,
        indicators: indicators.status === "fulfilled" ? indicators.value : [],
        economies: economies.status === "fulfilled" ? economies.value : [],
        failed: indicators.status === "rejected" || economies.status === "rejected",
      });
    }, WAIT_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [asks, query]);
  // What was found for other words is not shown under these.
  const now = asks && found?.query === query ? found : null;
  return { indicators: now?.indicators ?? [], economies: now?.economies ?? [], failed: now?.failed ?? false, loading: asks && !now };
}
