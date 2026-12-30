import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "cn";

import { DEPTH_GROUPS, depthSectionDomId, type DepthSectionId } from "@/development-dataworkbench/domain/depth";
import { messages } from "@/development-dataworkbench/platform/messages";

import { DEPTH_ICONS } from "./depth-icons";

const m = messages.depth;

// The In depth view's left menu (owner request 2026-12-10): the title, progress through the page,
// "Your lens", then the four groups (EXPLORE, LEARN, CREATE, EXCHANGE) and their items, each with an
// icon. It slides between 16rem and 4rem: collapsed, only the icons show (each keeps its name for
// screen readers and as a tooltip). The item in view is marked with aria-current, a splash bar and
// bold text (R-20: not colour alone). Presentational (R-27).
// Contrast on navy #002244: white 16:1, white/80 11.4:1, splash 9.2:1.
export function DepthMenu({
  active,
  progress,
  collapsed,
  onToggle,
  onSelect,
}: {
  active: DepthSectionId;
  progress: number;
  collapsed: boolean;
  onToggle: () => void;
  onSelect: (id: DepthSectionId) => void;
}) {
  const item = (id: DepthSectionId) => {
    const Icon = DEPTH_ICONS[id];
    const current = id === active;
    const label = m.sections[id].label;
    return (
      <li key={id}>
        <a
          href={`#${depthSectionDomId(id)}`}
          aria-current={current ? "location" : undefined}
          title={collapsed ? label : undefined}
          onClick={(event) => {
            event.preventDefault();
            onSelect(id);
          }}
          className={cn(
            "relative flex min-h-10 items-center gap-3 rounded-button text-sm text-white/80 transition-colors hover:bg-white/10 hover:text-white",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-splash focus-visible:outline-solid",
            collapsed ? "justify-center px-0" : "px-3",
            current && "bg-white/10 font-bold text-white"
          )}
        >
          {current ? (
            <span aria-hidden className="absolute inset-y-2 start-0 w-1 rounded-full bg-splash" />
          ) : null}
          <Icon aria-hidden className={cn("size-[18px] shrink-0", current ? "text-splash" : "text-white/80")} />
          <span className={cn("py-2 leading-snug", collapsed && "sr-only")}>{label}</span>
        </a>
      </li>
    );
  };

  return (
    <nav
      aria-label={m.menuLabel}
      className={cn(
        "flex h-full shrink-0 flex-col overflow-y-auto bg-navy py-4 transition-[width] duration-200 motion-reduce:transition-none",
        collapsed ? "w-16 px-2" : "w-64 px-3"
      )}
    >
      <div className={cn("flex items-center gap-2", collapsed ? "justify-center" : "justify-between ps-3")}>
        {collapsed ? null : <p className="text-lg font-extrabold tracking-[-0.01em] text-white">{m.title}</p>}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? m.expand : m.collapse}
          title={collapsed ? m.expand : m.collapse}
          className="inline-flex size-9 items-center justify-center rounded-button text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-splash focus-visible:outline-solid"
        >
          {collapsed ? <PanelLeftOpen aria-hidden className="size-[18px]" /> : <PanelLeftClose aria-hidden className="size-[18px]" />}
        </button>
      </div>

      {/* Progress: the share of sections seen. Collapsed, the bar stays and the figure is a tooltip. */}
      <div className={cn("mt-4 flex flex-col gap-2", collapsed ? "px-1" : "px-3")} title={collapsed ? m.progressValue(progress) : undefined}>
        {collapsed ? null : (
          <p className="text-[11px] font-bold tracking-[0.14em] text-white/80 uppercase">
            {m.progressLabel} <span aria-hidden>•</span> <span className="text-splash">{m.progress(progress)}</span>
          </p>
        )}
        <div
          role="progressbar"
          aria-label={m.progressLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-valuetext={m.progressValue(progress)}
          className="h-1.5 overflow-hidden rounded-full bg-white/15"
        >
          <div className="h-full rounded-full bg-splash transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <ul className="mt-5 flex flex-col gap-1">{item("yourLens")}</ul>

      {DEPTH_GROUPS.map((group) => (
        <div key={group.id} className="mt-5 flex flex-col gap-1">
          {collapsed ? (
            <>
              <span aria-hidden className="mx-auto mb-1 h-px w-8 bg-white/20" />
              <h2 className="sr-only">{m.groups[group.id]}</h2>
            </>
          ) : (
            <h2 className="mb-1 px-3 text-[11px] font-bold tracking-[0.14em] text-splash uppercase">{m.groups[group.id]}</h2>
          )}
          <ul className="flex flex-col gap-1">{group.items.map((id) => item(id))}</ul>
        </div>
      ))}
    </nav>
  );
}
