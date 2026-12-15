import {
  ALL_CLIENT_ECONOMIES,
  JOBS_CARDS,
  SCORECARD_CARDS,
  jobsWidgets,
  lensParts,
  scorecardInstitution,
  scorecardWidgets,
  scorecardYear,
} from "@/development-dataworkbench/domain/scorecard";
import { scopedAnswers, type LensScope } from "@/development-dataworkbench/domain/lens";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useJourneyStore } from "@/development-dataworkbench/state/journey-store";
import { useViewStore } from "@/development-dataworkbench/state/view-store";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

import { GlanceScorecard, type GlanceStory } from "./GlanceScorecard";

// The story At a glance tells for a lens: the scorecard for My lens and Full lens, Level 1 (the
// jobs story) for the Jobs lens, which keeps the rest of My lens (owner request 2026-12-10).
function storyFor(scope: LensScope, institutionShort: string, year: number): GlanceStory {
  if (scope === "jobs") {
    const j = messages.jobsStory;
    const widgets = jobsWidgets(year, j.sectorAxis);
    return {
      eyebrow: j.eyebrow(institutionShort, year),
      title: j.title,
      bottomLineLabel: j.bottomLineLabel,
      bottomLine: j.bottomLine,
      cardsLabel: j.cardsLabel,
      cards: JOBS_CARDS.map((id) => ({
        id,
        title: j.cards[id].title,
        body: j.cards[id].body,
        widgetTitle: j.cards[id].widget,
        content: widgets[id],
      })),
    };
  }
  const s = messages.scorecard;
  const widgets = scorecardWidgets(year);
  return {
    eyebrow: s.eyebrow(institutionShort, year),
    title: s.title,
    bottomLineLabel: s.bottomLineLabel,
    bottomLine: s.bottomLine,
    cardsLabel: s.cardsLabel,
    cards: SCORECARD_CARDS.map((id) => ({
      id,
      title: s.cards[id].title,
      body: s.cards[id].body,
      widgetTitle: s.cards[id].widget,
      content: widgets[id],
    })),
  };
}

// Reads the journey's lens and the report request for the scorecard (R-27: GlanceScorecard stays
// presentational). Without a journey (the workspace opened directly), the request's economies and
// the default institution stand in.
export function ScorecardScreen() {
  const scope = useViewStore((state) => state.lensScope);
  const answers = scopedAnswers(
    useJourneyStore((state) => state.answers),
    scope
  );
  const fields = useRequestStore((state) => state.fields);
  // The full lens is every client economy, so the request's economies do not stand in.
  const lens = lensParts(answers, scope === "full" ? "" : fields.economies);
  const year = scorecardYear(fields.period);
  return (
    <GlanceScorecard
      story={storyFor(scope, scorecardInstitution(answers.institution).short, year)}
      institution={lens.institution}
      economies={lens.economies}
      allEconomies={ALL_CLIENT_ECONOMIES}
      indicatorsYear={scope === "full" ? year : undefined}
    />
  );
}
