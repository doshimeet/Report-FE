import * as React from "react"
import { cn } from "cn"
import { Dialog as DialogPrimitive } from "radix-ui"

// Minimal shadcn-style sheet (Radix Dialog), written by hand: slides from the start edge. Radix
// gives the focus trap, Escape, focus return and aria-modal (R-21). The caller supplies the title
// and description so no string lives here (R-23). Motion follows design.md: 200ms in, 120ms out,
// none under reduced motion.
function Sheet(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger(props: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose(props: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-lg leading-6 font-semibold text-ink-heading", className)}
      {...props}
    />
  )
}

// PATCH: `side` ("start" by default, or "end") so a form can open from the end edge. PROPOSED widths
// (R-35): 20rem for the menu, 32rem for the new-report form.
const SIDES = {
  start:
    "start-0 w-[min(20rem,calc(100vw-3rem))] data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left",
  end: "end-0 w-[min(32rem,calc(100vw-1rem))] overflow-y-auto data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right",
} as const

function SheetContent({
  className,
  children,
  side = "start",
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { side?: keyof typeof SIDES }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="sheet-overlay"
        className="fixed inset-0 z-40 bg-scrim data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none"
      />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        aria-modal="true"
        className={cn(
          "fixed inset-y-0 z-50 flex flex-col gap-1 bg-background p-4 outline-none data-[state=closed]:animate-out data-[state=open]:animate-in motion-reduce:animate-none",
          SIDES[side],
          className
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger }
