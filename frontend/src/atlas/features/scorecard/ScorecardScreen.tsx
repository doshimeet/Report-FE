import { ALL_CLIENT_ECONOMIES, lensParts, scorecardInstitution, scorecardYear } from "@/atlas/domain/scorecard";
import { scopedAnswers } from "@/atlas/domain/lens";
import { useJourneyStore } from "@/atlas/state/journey-store";
import { useViewStore } from "@/atlas/state/view-store";
import { useRequestStore } from "@/atlas/state/request-store";

import { GlanceScorecard } from "./GlanceScorecard";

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
  return (
    <GlanceScorecard
      institutionShort={scorecardInstitution(answers.institution).short}
      institution={lens.institution}
      year={scorecardYear(fields.period)}
      economies={lens.economies}
      allEconomies={ALL_CLIENT_ECONOMIES}
    />
  );
}
