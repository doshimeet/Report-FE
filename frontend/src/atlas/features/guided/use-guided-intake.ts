import { useRef, useState } from "react";
import { useRouter } from "next/router";

import { economyNames } from "@/atlas/domain/tile-map";
import { messages } from "@/atlas/platform/messages";
import { reportEditorPath } from "@/atlas/platform/routes";
import { apiFetch } from "@/atlas/services/http";
import { reportError, waitForJob, type OutputLayout } from "@/atlas/services/report-document";
import type { Intake } from "@/atlas/services/types";
import {
  discoverGuided, reviewGuidedReport, storeGuidedReport,
  type GuidedCoverage, type GuidedDiscovery, type GuidedEconomy, type GuidedIndicator, type GuidedReview, type GuidedScope,
} from "@/atlas/services/guided";

const m = messages.guidedIntake;
type Mode = "freeform" | "guided";
type Stage = "request" | "details" | "review";

interface ReportDetails {
  economies: GuidedEconomy[];
  indicators: GuidedIndicator[];
  from: string;
  to: string;
  format: string;
  layout: OutputLayout;
  audience: string;
  tone: string;
  length: string;
}

const emptyDetails: ReportDetails = {
  economies: [], indicators: [], from: "", to: "", format: "country_profile",
  layout: "document", audience: "", tone: "", length: "",
};

export const guidedSeriesKey = ({ id, database }: Pick<GuidedIndicator, "id" | "database">) => `${database}/${id}`;

function economyHints(question: string) {
  const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const text = ` ${normalize(question)} `;
  return economyNames().filter((name) => text.includes(` ${normalize(name)} `)).slice(0, 6);
}

export function sharedYears(result: GuidedCoverage) {
  const [first = [], ...rest] = Object.values(result.years);
  return first.filter((year) => rest.every((years) => years.includes(year)));
}

function readDetails(result: GuidedDiscovery, question: string, mode: Mode): ReportDetails {
  const single = result.years.length === 1;
  const startsAtYear = single && /\b(?:since|starting (?:from|in)|from)\s+(?:18|19|20|21)\d{2}\b/i.test(question);
  const endsAtYear = single && /\b(?:until|up to|through)\s+(?:18|19|20|21)\d{2}\b/i.test(question);
  let lastYear = String(result.years.at(-1) ?? "");
  if (startsAtYear) lastYear = mode === "freeform"
    ? String(Math.max(result.years[0], new Date().getFullYear() - 1)) : "";
  return {
    economies: result.economies,
    indicators: result.recommended ?? [],
    from: endsAtYear ? "" : String(result.years[0] ?? ""),
    to: lastYear,
    format: result.report_type,
    layout: result.output_layout,
    audience: result.audience ?? "",
    tone: result.tone ?? "",
    length: result.length ?? "",
  };
}

function validYear(year: string) {
  return /^\d{4}$/.test(year) && Number(year) > 0;
}

function toScope(details: ReportDetails): GuidedScope | null {
  const { from, to, economies, indicators } = details;
  if (!economies.length || !indicators.length || !validYear(from) || !validYear(to) || Number(from) > Number(to)) return null;
  return {
    economies: economies.map(({ code }) => code),
    indicators: indicators.map(({ database, id }) => ({ database, id })),
    period: { from: Number(from), to: Number(to) },
  };
}

function missingDetails(details: ReportDetails, mode: Mode, unmatched: string[]) {
  const missing = [];
  if (details.format === "comparative_analysis" && details.economies.length < 2) missing.push(m.needsTwo);
  else if (!details.economies.length) missing.push("Specify at least one economy.");
  if (!validYear(details.from) || !validYear(details.to)) missing.push("Specify a year or a range of years.");
  else if (Number(details.from) > Number(details.to)) missing.push("Use a last year that is the same as or later than the first year.");
  if (!details.indicators.length) missing.push("Specify a Data360 indicator.");
  else if (mode === "freeform" && unmatched.length) missing.push("Clarify the topics without a Data360 match.");
  return missing;
}

function coversRequest(review: GuidedReview | null, details: ReportDetails) {
  return review !== null && review.series.length === details.indicators.length && review.series.every(({ coverage }) =>
    coverage && !coverage.ambiguous && Object.values(coverage.years).some((years) => years.length) &&
    (details.format !== "comparative_analysis" || sharedYears(coverage).length > 0));
}

export function useGuidedIntake(initialRequest = "") {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("request");
  const [question, setQuestion] = useState(initialRequest);
  const [mode, setMode] = useState<Mode>("freeform");
  const [details, setDetails] = useState(emptyDetails);
  const [discovery, setDiscovery] = useState<GuidedDiscovery | null>(null);
  const [review, setReview] = useState<GuidedReview | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const busy = useRef(false);
  const lastDiscovery = useRef<{ request: string; mode: Mode } | null>(null);
  const submission = useRef<{ signature: string; key: string } | null>(null);

  const unmatched = discovery?.unmatched_topics ?? [];
  const missing = missingDetails(details, mode, unmatched);
  const canCreate = Boolean(review && !missing.length && coversRequest(review, details));

  function changeDetails(patch: Partial<ReportDetails>) {
    setDetails((value) => ({ ...value, ...patch }));
    setReview(null);
    setError("");
  }

  function addEconomy(economy: GuidedEconomy) {
    if (!details.economies.some(({ code }) => code === economy.code)) changeDetails({ economies: [...details.economies, economy] });
  }

  function addIndicator(indicator: GuidedIndicator) {
    if (!details.indicators.some((item) => guidedSeriesKey(item) === guidedSeriesKey(indicator))) {
      changeDetails({ indicators: [...details.indicators, indicator] });
    }
  }

  async function loadReview(answers: ReportDetails) {
    setStage("review");
    setReview(null);
    setProgress("Preparing the outline preview and checking Data360…");
    setReview(await reviewGuidedReport(question.trim(), answers.format, toScope(answers)));
  }

  async function discover() {
    setProgress("Reading your request and searching Data360…");
    const request = question.trim();
    const result = await discoverGuided(request, economyHints(request));
    const answers = readDetails(result, request, mode);
    lastDiscovery.current = { request, mode };
    setDiscovery(result);
    setDetails(answers);
    return answers;
  }

  async function createOutline() {
    const scope = toScope(details);
    if (!scope || !canCreate) return;
    setProgress("Creating the report outline…");
    const personas = await apiFetch<(Intake["persona"] & Pick<Intake, "audience" | "tone" | "length">)[]>("/config/personas");
    const persona = personas.find(({ id }) => id === "researcher") ?? personas[0];
    if (!persona) throw new Error(m.outlineError);
    const input = {
      intake: {
        request: question.trim(), report_type: details.format, mode, output_layout: details.layout,
        persona: { id: persona.id, version: persona.version },
        audience: details.audience.trim() || persona.audience,
        tone: details.tone || persona.tone,
        length: details.length || persona.length,
        ...scope,
      },
    };
    const signature = JSON.stringify(input);
    if (submission.current?.signature !== signature) submission.current = { signature, key: crypto.randomUUID() };
    const { report_id, job_id } = await storeGuidedReport(input, submission.current.key);
    await waitForJob(job_id, (job) => setProgress(job.status === "queued" ? "Waiting for the outline job…" : "Creating the report outline…"));
    await router.push(reportEditorPath(report_id));
  }

  async function run(task: () => Promise<void>, fallback: string) {
    if (busy.current) return;
    busy.current = true;
    setError("");
    try {
      await task();
    } catch (cause) {
      setError(reportError(cause, fallback));
    } finally {
      busy.current = false;
      setProgress("");
    }
  }

  function next() {
    if (stage === "request") {
      if (!question.trim()) {
        setError(m.questionError);
        document.getElementById("guided-intake-question")?.focus();
        return;
      }
      return run(async () => {
        const reuse = discovery && lastDiscovery.current?.request === question.trim() && lastDiscovery.current.mode === mode;
        const answers = reuse ? details : await discover();
        if (mode === "guided") setStage("details");
        else await loadReview(answers);
      }, "The request could not be read. Try again.");
    }
    if (stage === "details") return run(() => loadReview(details), m.coverageError);
    return run(createOutline, m.outlineError);
  }

  function retryReview() {
    return run(async () => {
      const answers = mode === "freeform" && discovery?.search_issue ? await discover() : details;
      await loadReview(answers);
    }, m.coverageError);
  }

  function goTo(value: Stage) {
    if (busy.current) return;
    setError("");
    setStage(value);
  }

  return {
    stage, mode, question,
    setQuestion: (value: string) => { setQuestion(value); setError(""); },
    changeMode: (value: Mode) => { setMode(value); setError(""); },
    ...details, changeDetails, addEconomy, addIndicator,
    removeEconomy: (code: string) => changeDetails({ economies: details.economies.filter((item) => item.code !== code) }),
    removeIndicator: (key: string) => changeDetails({ indicators: details.indicators.filter((item) => guidedSeriesKey(item) !== key) }),
    pending: Boolean(progress), progress, error, review, retryReview, canCreate, missing, unmatched,
    suggested: discovery?.indicators ?? [], discoveryIssue: discovery?.search_issue ?? false,
    next, goTo,
  };
}

export type GuidedIntakeFlow = ReturnType<typeof useGuidedIntake>;
