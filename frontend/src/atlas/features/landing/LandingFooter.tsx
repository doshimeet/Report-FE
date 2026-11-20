import { messages } from "@/atlas/platform/messages";

// Closing note (R-37: states that app figures are sample data). Navy surface, white text.
// PROPOSED (R-35): 32px vertical padding, 1200px max width.
export function LandingFooter() {
  return (
    <footer className="bg-accent-foreground text-card">
      <div className="mx-auto max-w-[75rem] px-4 py-8 sm:px-6">
        <p>{messages.landing.closingNote}</p>
      </div>
    </footer>
  );
}
