import {
  BookOpenText,
  FilePlus2,
  Globe2,
  LayoutDashboard,
  Library,
  Map,
  Palette,
  ScanEye,
  Share2,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import type { DepthSectionId } from "@/development-dataworkbench/domain/depth";

// One icon per In depth section, shown in the menu (and alone when it is collapsed) and on the
// section's own heading. Report builder shares the Report generator icon of the top bar.
export const DEPTH_ICONS: Record<DepthSectionId, LucideIcon> = {
  yourLens: ScanEye,
  ourResults: Trophy,
  resultsMap: Map,
  resultsNarratives: BookOpenText,
  developmentContext: Globe2,
  knowledgeStories: Library,
  dashboard: LayoutDashboard,
  lensArt: Palette,
  reportBuilder: FilePlus2,
  shareKnowledge: Share2,
};
