import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/router";
import { ArrowUp } from "lucide-react";

import { BUILDER_SECTION, DEPTH_SECTIONS, depthProgress, depthSectionDomId, isDepthSection, type DepthSectionId } from "@/atlas/domain/depth";
import { COUNTRY_GROUPS, REGIONS } from "@/atlas/domain/journey";
import { scopedAnswers } from "@/atlas/domain/lens";
import { depthWidgets } from "@/atlas/domain/depth-widgets";
import { ALL_CLIENT_ECONOMIES, lensParts, scorecardYear } from "@/atlas/domain/scorecard";
import { messages } from "@/atlas/platform/messages";
import { ROUTES } from "@/atlas/platform/routes";
import { useJourneyStore } from "@/atlas/state/journey-store";
import { useRequestStore } from "@/atlas/state/request-store";
import { useViewStore } from "@/atlas/state/view-store";

import { DepthMenu } from "./DepthMenu";
import { DepthSection } from "./DepthSection";
import { DepthWidgetGrid } from "./DepthWidgetGrid";
import { LensSummary } from "./LensSummary";

const m = messages.depth;

const labelsFor = (ids: string[], options: readonly { id: string; label: string }[]) =>
  ids.map((id) => options.find((option) => option.id === id)?.label ?? id);

// The In depth view (owner request 2026-12-10): the sliding menu on the left and, beside it, one
// full-screen section per menu item. The menu follows the section in view and counts the sections
// scrolled as progress; choosing an item scrolls to its section. Report builder holds the canvas editor
// (`builder`), and the top bar's Report generator brings it into view.
export function DepthScreen({ builder }: { builder: ReactNode }) {
  const router = useRouter();
  const scroller = useRef<HTMLElement>(null);
  const [active, setActive] = useState<DepthSectionId>(DEPTH_SECTIONS[0]);
  const [progress, setProgress] = useState(0);
  const collapsed = useViewStore((state) => state.depthMenuCollapsed);
  const toggleMenu = useViewStore((state) => state.toggleDepthMenu);
  const request = useViewStore((state) => state.depthSectionRequest);
  const requestSection = useViewStore((state) => state.requestDepthSection);

  const scope = useViewStore((state) => state.lensScope);
  const answers = scopedAnswers(
    useJourneyStore((state) => state.answers),
    scope
  );
  const changeLens = useJourneyStore((state) => state.changeLens);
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

  // Progress and the current section both follow the scroll position, up as well as down. The
  // current section is the last one whose top has passed 40% of the visible height, which works for
  // any window height (a section can be taller than the window). React skips a render when neither
  // value changed, so updating on every scroll event stays cheap.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const update = () => {
      setProgress(depthProgress(root.scrollTop, root.scrollHeight, root.clientHeight));
      const line = root.getBoundingClientRect().top + root.clientHeight * 0.4;
      let current: DepthSectionId = DEPTH_SECTIONS[0];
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

  // Report generator (or anything else) asked for a section: bring it into view once.
  useEffect(() => {
    if (!request) return;
    scrollTo(request, false);
    requestSection(null);
  }, [request, requestSection, scrollTo]);

  return (
    <div className="relative flex min-h-0 flex-1">
      <DepthMenu
        active={active}
        progress={progress}
        collapsed={collapsed}
        onToggle={toggleMenu}
        onSelect={(id) => scrollTo(id)}
      />
      <main
        id="main"
        ref={scroller}
        tabIndex={-1}
        className="min-h-0 min-w-0 flex-1 snap-y snap-proximity overflow-y-auto outline-none"
      >
        {DEPTH_SECTIONS.map((id, index) => {
          if (id === BUILDER_SECTION) {
            return (
              <DepthSection key={id} id={id} bare>
                {builder}
              </DepthSection>
            );
          }
          const tinted = index % 2 === 1;
          if (id === "yourLens") {
            return (
              <DepthSection
                key={id}
                id={id}
                tinted={tinted}
                hero={{
                  title: m.lensHero(m.lensPlace(lens.economies, ALL_CLIENT_ECONOMIES)),
                  text: m.lensSubtext(lens.institution, answers.outcomes.length, year - 4, year),
                }}
              >
                <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                  <DepthWidgetGrid widgets={widgets.yourLens ?? []} />
                  <LensSummary
                    rows={[
                      { label: m.lensRegions, values: labelsFor(answers.regions, REGIONS) },
                      { label: m.lensGroups, values: labelsFor(answers.groups, COUNTRY_GROUPS) },
                      {
                        label: m.lensEconomies,
                        values: lens.economies.length ? lens.economies : [messages.scorecard.allEconomies(ALL_CLIENT_ECONOMIES)],
                      },
                      { label: m.lensOutcomes, values: answers.outcomes },
                      { label: m.lensInstitution, values: [lens.institution] },
                    ]}
                    onChangeLens={() => {
                      changeLens();
                      void router.push(ROUTES.start);
                    }}
                  />
                </div>
              </DepthSection>
            );
          }
          const sectionWidgets = widgets[id];
          return (
            <DepthSection key={id} id={id} tinted={tinted}>
              {sectionWidgets ? <DepthWidgetGrid widgets={sectionWidgets} /> : null}
            </DepthSection>
          );
        })}
      </main>
      {/* Jump to top: shown once the page is scrolled past its first screen. Left out over Report
          builder, where the canvas has its own controls in that corner; the menu still leads back. */}
      {active !== DEPTH_SECTIONS[0] && active !== BUILDER_SECTION ? (
        <button
          type="button"
          onClick={() => {
            scrollTo(DEPTH_SECTIONS[0]);
            scroller.current?.focus({ preventScroll: true });
          }}
          aria-label={m.toTop}
          title={m.toTop}
          className="absolute end-6 bottom-6 z-20 inline-flex items-center gap-2 rounded-full bg-navy px-4 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-navy-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          <ArrowUp aria-hidden className="size-4 text-splash" />
          {m.toTopShort}
        </button>
      ) : null}
    </div>
  );
}
