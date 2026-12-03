import { useId, type ReactNode } from "react";
import { Maximize2, MessageCircle, Send, X } from "lucide-react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { cn } from "cn";

import { messages } from "@/atlas/platform/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

// Presentational (R-27). The chat shell: a floating button that opens a small non-modal dialog
// (Radix Popover: Escape closes, focus moves in on open and returns to the button, R-21). Outside
// clicks do not close it. Clarification is not available yet, so the dialog only says so and its
// input is disabled: there is nothing to send to (no backend). The chat does not open by itself.
//
// It also owns the bottom-end cluster: `leading` (the Generate card) sits above the chat button, and
// the dialog is anchored to the whole cluster and opens above it, so the dialog never covers the
// Generate card or the button.
export function ClarifyChat({ leading }: { leading?: ReactNode }) {
  const titleId = useId();
  return (
    <Popover.Root>
      <Popover.Anchor asChild>
        {/* Sits 40px above the bottom edge, clear of the React Flow attribution. */}
        <div className="absolute bottom-10 end-4 z-10 flex max-w-[calc(100%-2rem)] flex-col items-end gap-3">
          {leading}
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={messages.chat.open}
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-full border border-white/20 bg-gradient-to-br from-navy via-primary to-primary-hover text-white shadow-[0_8px_25px_rgba(0,100,160,0.35)] transition-transform duration-200 hover:scale-105 active:scale-95",
            FOCUS
          )}
        >
          <MessageCircle aria-hidden className="size-6" />
        </button>
      </Popover.Trigger>
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="end"
          sideOffset={12}
          collisionPadding={16}
          tabIndex={-1}
          aria-labelledby={titleId}
          onOpenAutoFocus={(event) => {
            // Focus the dialog itself, so a screen reader reads its name first.
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          onInteractOutside={(event) => event.preventDefault()}
          className="z-50 flex max-h-[min(36rem,var(--radix-popover-content-available-height))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-popover text-popover-foreground shadow-lg outline-none"
        >
          <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-navy to-primary-hover px-4 py-3 text-white">
            <h2 id={titleId} className="text-lg leading-6 font-semibold text-white">
              {messages.chat.title}
            </h2>
            <Button
              asChild
              variant="ghost"
              className={`ms-auto h-11 shrink-0 text-white/80 hover:bg-white/10 hover:text-white ${FOCUS}`}
            >
              <Link href="/chat">
                <Maximize2 aria-hidden />
                {messages.chat.fullScreen}
              </Link>
            </Button>
            <Popover.Close asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={messages.chat.close}
                className={`size-11 shrink-0 text-white/80 hover:bg-white/10 hover:text-white ${FOCUS}`}
              >
                <X aria-hidden />
              </Button>
            </Popover.Close>
          </div>

          <p className="px-4 py-3 text-base">{messages.chat.notAvailable}</p>

          <form onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-1 border-t border-line px-4 py-3">
            <Label htmlFor="chat-input" className="text-[0.8125rem] font-semibold text-ink-muted">
              {messages.chat.inputLabel}
            </Label>
            <div className="flex gap-2">
              <Input
                id="chat-input"
                disabled
                placeholder={messages.chat.inputPlaceholder}
                className="h-11 text-base"
              />
              <Button type="submit" size="icon" disabled aria-label={messages.chat.send} className="size-11 shrink-0">
                <Send aria-hidden />
              </Button>
            </div>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
