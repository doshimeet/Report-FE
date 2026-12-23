import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { SectionStyle } from "@/development-dataworkbench/domain/widget-sections";

// The format chosen for texts before the API kept one with each text (owner request 2026-12-23). It is only
// read: a new choice is saved with the text (live/text-content.ts), over what is here.
export const useElementFormats = create<{ byWidget: Record<string, SectionStyle> }>()(
  persist(() => ({ byWidget: {} }), { name: "atlas-element-formats" })
);
