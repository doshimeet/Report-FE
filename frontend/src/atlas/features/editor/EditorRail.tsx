import type { ComponentType, SVGProps } from "react";
import { cn } from "cn";
import { ListTree, Maximize2, MessageSquare, Minimize2, Plus, SlidersHorizontal } from "lucide-react";

import { messages } from "@/atlas/platform/messages";

import type { ReportPanelTab } from "./ReportPanel";

const m = messages.editorRail;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

// One rail item: the icon in a soft pill above a short label. "On" shows by more than colour
// (R-20): the pill fills, the label turns bold, and the button reads as pressed or expanded.
function RailButton({
  icon: Icon,
  label,
  name,
  on,
  onClick,
  ...aria
}: {
  icon: Icon;
  label: string;
  /** The accessible name, when it says more than the visible label. */
  name?: string;
  on: boolean;
  onClick: () => void;
  "aria-pressed"?: boolean;
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      onClick={onClick}
      data-on={on}
      className={cn("group flex w-full flex-col items-center gap-1 rounded-xl py-1.5 text-ink-muted", FOCUS)}
      {...aria}
    >
      <span
        aria-hidden
        className="flex h-8 w-11 items-center justify-center rounded-full transition-colors group-hover:bg-tint group-data-[on=true]:bg-primary group-data-[on=true]:text-primary-foreground"
      >
        <Icon className="size-[18px]" />
      </span>
      <span className="text-xs leading-none font-medium group-hover:text-ink group-data-[on=true]:font-bold group-data-[on=true]:text-ink-heading">
        {label}
      </span>
    </button>
  );
}

// Presentational (R-27). A slim icon rail on the left edge of the editor, in place of the Chat
// button in the sub-bar and the title of the chat sidebar (owner request 2026-12-09, after a
// reference with icon-over-label items). Chat and Full view drive the chat; Add, Outline and
// Properties open the report panel on that tab (pressed again, they close it). PROPOSED (R-35):
// 72px wide, 32px by 44px icon pill, 12px labels (the FOUNDATIONS caption size).
export function EditorRail({
  chatOpen,
  chatFull,
  chatId,
  onToggleChat,
  onToggleFull,
  panelOpen,
  panelTab,
  panelId,
  onPanelTab,
}: {
  chatOpen: boolean;
  chatFull: boolean;
  chatId: string;
  onToggleChat: () => void;
  onToggleFull: () => void;
  panelOpen: boolean;
  panelTab: ReportPanelTab;
  panelId: string;
  /** Opens the panel on this tab, or closes it when it already shows it. */
  onPanelTab: (tab: ReportPanelTab) => void;
}) {
  const panelItems: { tab: ReportPanelTab; icon: Icon; label: string }[] = [
    { tab: "add", icon: Plus, label: m.add },
    { tab: "outline", icon: ListTree, label: m.outline },
    { tab: "properties", icon: SlidersHorizontal, label: m.properties },
  ];
  return (
    <nav
      aria-label={m.label}
      className="z-30 flex w-[4.5rem] shrink-0 flex-col items-center gap-1 border-e border-border bg-card px-1.5 py-3"
    >
      <RailButton
        icon={MessageSquare}
        label={m.chat}
        name={chatOpen ? m.chatClose : m.chatOpen}
        on={chatOpen && !chatFull}
        aria-expanded={chatOpen}
        aria-controls={chatId}
        onClick={onToggleChat}
      />
      <RailButton
        icon={chatFull ? Minimize2 : Maximize2}
        label={m.fullView}
        name={chatFull ? m.fullViewClose : m.fullViewOpen}
        on={chatFull}
        aria-pressed={chatFull}
        onClick={onToggleFull}
      />
      <span aria-hidden className="my-2 h-px w-8 bg-border" />
      {panelItems.map(({ tab, icon, label }) => {
        const on = panelOpen && !chatFull && panelTab === tab;
        return (
          <RailButton
            key={tab}
            icon={icon}
            label={label}
            name={m.panelLabel(label)}
            on={on}
            aria-pressed={on}
            aria-controls={panelId}
            onClick={() => onPanelTab(tab)}
          />
        );
      })}
    </nav>
  );
}
