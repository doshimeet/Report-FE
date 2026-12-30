import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";

import { BUILDER_SECTION, DEPTH_SECTIONS, depthSectionDomId, isDepthSection, type DepthSectionId } from "@/development-dataworkbench/domain/depth";
import { scopedAnswers } from "@/development-dataworkbench/domain/lens";
import { depthWidgets } from "@/development-dataworkbench/demo/depth-widgets";
import { lensParts, scorecardYear } from "@/development-dataworkbench/domain/scorecard";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useJourneyStore } from "@/development-dataworkbench/state/journey-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";

import { WorkspaceSidebar, type SidebarTools, type SidebarView } from "@/development-dataworkbench/features/chat/WorkspaceSidebar";
import { DepthSection } from "./DepthSection";
import { DepthWidgetGrid } from "./DepthWidgetGrid";
import { useAddToReport } from "./use-add-to-report";

const m = messages.depth;

// The workspace leaves out Your lens (owner request 2026-12-10): the request in the header already
// says what the report covers, and the lens switch is gone.
const SECTIONS = DEPTH_SECTIONS.filter((id) => id !== "yourLens");

// The In depth view (owner request 2026-12-10): one full-screen section per topic, with the
// workspace sidebar on the left (chat and the report tools; it replaced the In depth menu, owner request 2026-12-10). Report builder holds the canvas editor
// (`builder`), and the top bar's Report generator brings it into view.
export function DepthScreen({
  builder,
  tools,
  sidebarView,
  onSidebarView,
  onGuided,
}: {
  builder: ReactNode;
  /** Widgets, Templates and Layouts, shown in the left sidebar. */
  tools: SidebarTools;
  sidebarView: SidebarView;
  onSidebarView: (view: SidebarView) => void;
  onGuided: () => void;
}) {
  const scroller = useRef<HTMLElement>(null);
  const [active, setActive] = useState<DepthSectionId>(BUILDER_SECTION);
  const report = useAddToReport();
  const collapsed = useViewStore((state) => state.depthMenuCollapsed);
  const toggleMenu = useViewStore((state) => state.toggleDepthMenu);
  const request = useViewStore((state) => state.depthSectionRequest);
  const requestSection = useViewStore((state) => state.requestDepthSection);

  const scope = useViewStore((state) => state.lensScope);
  const answers = scopedAnswers(
    useJourneyStore((state) => state.answers),
    scope
  );
  const economiesField = useRequestStore((state) => state.fields.economies);
  const lens = lensParts(answers, scope === "full" ? "" : economiesField);
  const year = scorecardYear(useRequestStore((state) => state.fields.period));
  // Sample widgets for the demo (R-37), drawn for the lens in use.
  const widgets = depthWidgets({ economies: lens.economies, outcomes: answers.outcomes, year });

  const scrollTo = useCallback((id: DepthSectionId, smooth = true) => {
    const target = document.getElementById(depthSectionDomId(id));
    if (!target || !scroller.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = scroller.current;
    const top = root.scrollTop + target.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTo({ top, behavior: smooth && !reduce ? "smooth" : "auto" });
  }, []);

  // The current section follows the scroll position, up as well as down. The
  // current section is the last one whose top has passed 40% of the visible height, which works for
  // any window height (a section can be taller than the window). React skips a render when neither
  // value changed, so updating on every scroll event stays cheap.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const update = () => {
      const line = root.getBoundingClientRect().top + root.clientHeight * 0.4;
      let current: DepthSectionId = SECTIONS[0];
      root.querySelectorAll<HTMLElement>("[data-depth-section]").forEach((section) => {
        const id = section.dataset.depthSection;
        if (id && isDepthSection(id) && section.getBoundingClientRect().top <= line) current = id;
      });
      setActive(current);
    };
    update();
    root.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      root.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  // The workspace opens on its canvas (owner request 2026-12-10: "when a user clicks at workspace,
  // start with a blank canvas"); the sections above stay a scroll away. Once, on mount.
  useEffect(() => {
    scrollTo(BUILDER_SECTION, false);
  }, [scrollTo]);

  // Report generator (or anything else) asked for a section: bring it into view once.
  useEffect(() => {
    if (!request) return;
    scrollTo(request, false);
    requestSection(null);
  }, [request, requestSection, scrollTo]);

  return (
    <div className="relative flex min-h-0 flex-1">
      <WorkspaceSidebar
        collapsed={collapsed}
        onToggle={toggleMenu}
        tools={tools}
        view={sidebarView}
        onView={onSidebarView}
        onGuided={onGuided}
      />
      <main
        id="main"
        ref={scroller}
        tabIndex={-1}
        className="min-h-0 min-w-0 flex-1 snap-y snap-proximity overflow-y-auto outline-none"
      >
        {SECTIONS.map((id, index) => {
          if (id === BUILDER_SECTION) {
            return (
              <DepthSection key={id} id={id} bare>
                {builder}
              </DepthSection>
            );
          }
          const tinted = index % 2 === 1;
          const sectionWidgets = widgets[id];
          return (
            <DepthSection key={id} id={id} tinted={tinted}>
              {sectionWidgets ? (
                <DepthWidgetGrid widgets={sectionWidgets} added={report.added} onAdd={report.add} />
              ) : null}
            </DepthSection>
          );
        })}
      </main>
      <p role="status" className="sr-only">
        {report.status}
      </p>
      {/* Jump to top: shown once the page is scrolled past its first screen. Left out over Report
          builder, where the canvas has its own controls in that corner; the menu still leads back. */}
      {active !== SECTIONS[0] && active !== BUILDER_SECTION ? (
        <button
          type="button"
          onClick={() => {
            scrollTo(SECTIONS[0]);
            scroller.current?.focus({ preventScroll: true });
          }}
          aria-label={m.toTop}
          title={m.toTop}
          className="absolute end-6 bottom-6 z-20 inline-flex items-center gap-2 rounded-button bg-navy px-4 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-navy-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          <ArrowUp aria-hidden className="size-4 text-splash" />
          {m.toTopShort}
        </button>
      ) : null}
    </div>
  );
}
