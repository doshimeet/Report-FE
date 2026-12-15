// Pure TypeScript: no React in the domain layer (R-28).
//
// The indicators a report can be asked for by name, and the ones suggested for a topic. FIXTURE
// (R-26) and PROPOSED (R-35): the backend's indicator search will replace both the list and the
// matching. Names follow the common titles of the World Development Indicators.

type Topic = "economy" | "jobs" | "people" | "health" | "education" | "climate" | "digital";

interface IndicatorOption {
  name: string;
  topic: Topic;
  pattern: RegExp;
}

// Longer phrases first: a matched phrase is taken out of the text, so "population growth" is not
// also read as growth, nor "GDP per capita" as GDP.
const INDICATORS: readonly IndicatorOption[] = [
  { name: "GDP per capita", topic: "economy", pattern: /\b(gdp|gni) per (capita|person|head)\b|\bper capita (gdp|gni|income)\b|\bincomes?( per (capita|person|head))?\b/gi },
  { name: "Population growth", topic: "people", pattern: /\bpopulation growth\b/gi },
  { name: "GDP growth", topic: "economy", pattern: /\b(real )?gdp growth\b|\beconomic growth\b|\bgrowth( rates?)?\b/gi },
  { name: "Inflation", topic: "economy", pattern: /\binflation\b|\bconsumer prices?\b|\bcost of living\b/gi },
  { name: "Government debt", topic: "economy", pattern: /\b((public|government|national|external) )?debt\b/gi },
  { name: "Foreign direct investment", topic: "economy", pattern: /\bforeign (direct )?investment\b|\bfdi\b/gi },
  { name: "Remittances", topic: "economy", pattern: /\bremittances?\b/gi },
  { name: "Trade (share of GDP)", topic: "economy", pattern: /\btrade\b|\bexports?\b|\bimports?\b/gi },
  { name: "Youth unemployment rate", topic: "jobs", pattern: /\byouth unemployment( rate)?\b/gi },
  { name: "Unemployment rate", topic: "jobs", pattern: /\bunemployment( rate)?\b|\bjoblessness\b/gi },
  { name: "Labour force participation", topic: "jobs", pattern: /\blabou?r force( participation)?\b/gi },
  { name: "Poverty rate", topic: "people", pattern: /\bpoverty( rates?)?\b/gi },
  { name: "Income inequality (Gini index)", topic: "people", pattern: /\binequality\b|\bgini\b/gi },
  { name: "Life expectancy", topic: "health", pattern: /\blife expectancy\b/gi },
  { name: "Under-five mortality rate", topic: "health", pattern: /\b(child|infant|under[- ]?(5|five)) mortality( rate)?\b/gi },
  { name: "Health expenditure", topic: "health", pattern: /\bhealth(care)? (spending|expenditure)\b/gi },
  { name: "School enrolment rate", topic: "education", pattern: /\b(school )?enrol(l)?ment( rate)?\b/gi },
  { name: "Literacy rate", topic: "education", pattern: /\bliteracy( rate)?\b/gi },
  { name: "Education expenditure", topic: "education", pattern: /\beducation (spending|expenditure)\b/gi },
  { name: "CO2 emissions", topic: "climate", pattern: /\b(co2|carbon|greenhouse gas)( emissions?)?\b|\bemissions?\b/gi },
  { name: "Renewable energy share", topic: "climate", pattern: /\brenewables?( energy)?( share)?\b/gi },
  { name: "Access to electricity", topic: "climate", pattern: /\baccess to electricity\b|\belectricity( access)?\b|\belectrification\b/gi },
  { name: "Internet users", topic: "digital", pattern: /\binternet( users?| access)?\b|\bbroadband\b/gi },
  { name: "Population", topic: "people", pattern: /\bpopulation\b/gi },
  { name: "GDP", topic: "economy", pattern: /\bgdp\b(?! ?\))|\bgross domestic product\b/gi },
];

const TOPICS: readonly { topic: Topic; pattern: RegExp }[] = [
  { topic: "health", pattern: /\bhealth\w*|\bhospitals?\b|\bdisease/i },
  { topic: "education", pattern: /\beducation\w*|\bschools?\b|\blearning\b/i },
  { topic: "climate", pattern: /\bclimate\b|\benvironment\w*|\benergy\b|\bgreen\b/i },
  { topic: "jobs", pattern: /\bjobs?\b|\bemployment\b|\blabou?r\b|\bworkforce\b/i },
  { topic: "digital", pattern: /\bdigital\b|\btechnology\b|\bconnectivity\b/i },
  { topic: "people", pattern: /\bsocial\b|\bdemograph\w*|\bwelfare\b|\bpeople\b/i },
  { topic: "economy", pattern: /\beconom(y|ic)\b|\bmacro\w*|\bfiscal\b|\bfinanc\w*/i },
];

// When the request gives no topic: one or two from each of the widest areas.
const COMMON = ["GDP growth", "GDP per capita", "Inflation", "Unemployment rate", "Poverty rate", "Life expectancy"];
// A few to start from; the rest are in the list (owner request 2026-12-15).
const SUGGESTED = 4;

export const INDICATOR_NAMES: readonly string[] = INDICATORS.map((indicator) => indicator.name).sort((a, b) =>
  a.localeCompare(b)
);

/** The indicators a text names, each once, in the order it names them. */
export function indicatorsIn(text: string): string[] {
  let rest = text;
  const found: { name: string; at: number }[] = [];
  const take = (name: string, pattern: RegExp) => {
    const at = rest.search(new RegExp(pattern.source, "i"));
    if (at === -1) return;
    found.push({ name, at });
    // Same length, so the places of the others do not move.
    rest = rest.replace(pattern, (match) => " ".repeat(match.length));
  };
  // A name as this list writes it (a chosen suggestion), before the looser words.
  for (const { name } of [...INDICATORS].sort((a, b) => b.name.length - a.name.length)) {
    take(name, new RegExp(`(?<!\\w)${name.replace(/[()]/g, "\\$&")}(?!\\w)`, "gi"));
  }
  for (const { name, pattern } of INDICATORS) take(name, pattern);
  return [...new Set(found.sort((a, b) => a.at - b.at).map((hit) => hit.name))];
}

/** Indicators to offer for a text: the ones it names, those of the topics it mentions, the ones its
 *  document names, then others on the topics of those named, then the common ones. */
export function suggestIndicators(text: string, document: string): string[] {
  const topics = TOPICS.filter(({ pattern }) => pattern.test(text)).map(({ topic }) => topic);
  const on = (wanted: readonly Topic[]) =>
    wanted.flatMap((topic) => INDICATORS.filter((i) => i.topic === topic).map((i) => i.name));
  const named = indicatorsIn(text);
  const related = INDICATORS.filter((i) => named.includes(i.name)).map((i) => i.topic);
  return [...new Set([...named, ...on(topics), ...indicatorsIn(document).slice(0, 3), ...on(related), ...COMMON])].slice(
    0,
    SUGGESTED
  );
}
