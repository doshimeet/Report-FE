import { Check, Palette } from "lucide-react";
import { cn } from "cn";

import { THEMES, THEME_SWATCHES } from "@/atlas/domain/theme";
import { usePopover } from "@/atlas/features/editor/use-popover";
import { messages } from "@/atlas/platform/messages";
import { useThemeStore } from "@/atlas/state/theme-store";

const m = messages.workspaceBar;

// The colour theme switch: an icon button opening a short menu of themes, each with its navy and
// splash swatch. The current theme has a tick and aria-checked (R-20: not the swatch alone).
export function ThemeMenu() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const [ref, menu] = usePopover();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        data-popover-trigger
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-label={m.theme}
        title={m.theme}
        onClick={menu.toggle}
        className="inline-flex size-9 items-center justify-center rounded-full text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        <Palette aria-hidden className="size-[18px] text-splash" />
      </button>
      {menu.open ? (
        <div
          role="menu"
          aria-label={m.theme}
          className="chrome-reset absolute end-0 top-full z-50 mt-2 w-60 rounded-2xl border border-border bg-popover p-1.5 shadow-xl"
        >
          {THEMES.map((id) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={theme === id}
              onClick={() => {
                setTheme(id);
                menu.setOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-sm text-ink hover:bg-accent",
                "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring focus-visible:outline-solid",
                theme === id && "font-bold"
              )}
            >
              <span aria-hidden className="flex shrink-0 overflow-hidden rounded-full ring-1 ring-border">
                <span className="size-4" style={{ background: THEME_SWATCHES[id].base }} />
                <span className="size-4" style={{ background: THEME_SWATCHES[id].splash }} />
              </span>
              <span className="flex-1">{m.themes[id]}</span>
              {theme === id ? <Check aria-hidden className="size-4 text-primary" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
