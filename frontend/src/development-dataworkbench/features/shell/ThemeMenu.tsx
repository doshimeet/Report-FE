import { Check, Moon, Palette, Sun } from "lucide-react";
import { cn } from "cn";

import { THEMES, THEME_MODES, THEME_SWATCHES } from "@/development-dataworkbench/domain/theme";
import { usePopover } from "@/development-dataworkbench/features/editor/use-popover";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useThemeStore } from "@/development-dataworkbench/state/theme-store";

const m = messages.workspaceBar;

const ITEM = cn(
  "flex w-full items-center gap-3 rounded-button px-3 py-2 text-start text-sm text-ink hover:bg-accent",
  "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring focus-visible:outline-solid"
);

// The colour theme switch: an icon button opening a short menu of themes, each with its navy and
// splash swatch, then light or dark, which works with every theme (owner request 2026-12-12). The current theme has a tick and aria-checked (R-20: not the swatch alone).
export function ThemeMenu() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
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
        className="inline-flex size-9 items-center justify-center rounded-button text-ink-muted hover:bg-tint hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        <Palette aria-hidden className="size-[18px]" />
      </button>
      {menu.open ? (
        <div
          role="menu"
          aria-label={m.theme}
          className="chrome-reset absolute end-0 top-full z-50 mt-2 w-60 rounded-2xl border border-border bg-popover p-1.5 shadow-xl"
        >
          <div role="group" aria-label={m.theme}>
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
              className={cn(ITEM, theme === id && "font-bold")}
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
          <div role="group" aria-label={m.mode} className="mt-1.5 border-t border-border pt-1.5">
            {THEME_MODES.map((id) => {
              const Icon = id === "dark" ? Moon : Sun;
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={mode === id}
                  onClick={() => {
                    setMode(id);
                    menu.setOpen(false);
                  }}
                  className={cn(ITEM, mode === id && "font-bold")}
                >
                  <Icon aria-hidden className="mx-2 size-4 shrink-0" />
                  <span className="flex-1">{m.modes[id]}</span>
                  {mode === id ? <Check aria-hidden className="size-4 text-primary" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
