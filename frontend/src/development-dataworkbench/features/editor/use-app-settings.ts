import { useMemo } from "react";
import { create } from "zustand";

import { settleSettings, type AppSettings, type SettledSettings } from "@/development-dataworkbench/domain/app-settings";
import { DEFAULT_SOURCES } from "@/development-dataworkbench/domain/request";
import type { SettledPlaces } from "@/development-dataworkbench/domain/place-ids";
import { reasonOf, useLive } from "@/development-dataworkbench/live/backend";
import { messages } from "@/development-dataworkbench/platform/messages";
import { putSettings } from "@/development-dataworkbench/services/reports";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

import { isKept, isUnknown } from "./use-places";

/** The settings of a report the API does not hold (the demo), for this session. */
const useOwn = create<{ reportId: string; settings: AppSettings }>(() => ({ reportId: "", settings: {} }));
const NONE: AppSettings = {};

export interface AppSettingsState {
  chosen: AppSettings;
  settled: SettledSettings;
  /** Resolves to what went wrong, or null. */
  save: (next: AppSettings) => Promise<string | null>;
}

/** The settings of the application the report is published as (owner request 2026-12-24), kept with the report. */
export function useAppSettings(pages: SettledPlaces["pages"]): AppSettingsState {
  const report = useLive((state) => state.report);
  const requestId = useRequestStore((state) => state.reportId);
  const own = useOwn((state) => (state.reportId === requestId ? state.settings : NONE));
  const chosen = (report ? report.settings : own) ?? NONE;
  const indicators = report?.intake.indicators;
  const settled = useMemo(() => {
    const used = [...new Set(indicators?.map((indicator) => indicator.source ?? DEFAULT_SOURCES[0]))];
    return settleSettings(chosen, used.length > 0 ? used : DEFAULT_SOURCES, pages.map((page) => page.id).filter(isKept));
  }, [chosen, indicators, pages]);

  const save = async (next: AppSettings): Promise<string | null> => {
    if (!report) {
      useOwn.setState({ reportId: requestId, settings: next });
      return null;
    }
    try {
      await putSettings(report.id, next);
    } catch (error) {
      return isUnknown(error) ? messages.appSettings.notSupported : reasonOf(error);
    }
    const now = useLive.getState().report;
    if (now?.id === report.id) useLive.setState({ report: { ...now, settings: next } });
    return null;
  };
  return { chosen, settled, save };
}
