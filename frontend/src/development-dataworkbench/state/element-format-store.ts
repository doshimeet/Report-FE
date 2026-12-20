import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { SectionStyle } from "@/development-dataworkbench/domain/widget-sections";

// The font, size, colour and alignment chosen for each text. The API keeps no such field, so they are kept
// in this browser, as the calculations are (statistics-store.ts). The downloads, which the API makes, do
// not have them.
export const useElementFormats = create<{ byWidget: Record<string, SectionStyle> }>()(
  persist(() => ({ byWidget: {} }), { name: "atlas-element-formats" })
);

export function saveFormat(widgetId: string, style: SectionStyle) {
  useElementFormats.setState((state) => ({ byWidget: { ...state.byWidget, [widgetId]: style } }));
}
