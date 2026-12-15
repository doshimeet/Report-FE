import { useRef, useState } from "react";
import { useRouter } from "next/router";

import { economyNames } from "@/atlas/domain/tile-map";
import { messages } from "@/atlas/platform/messages";
import { reportEditorPath } from "@/atlas/platform/routes";
import { apiFetch } from "@/atlas/services/http";
import { reportError, waitForJob } from "@/atlas/services/report-document";
import type { Intake } from "@/atlas/services/types";
import {
  checkGuidedCoverage, discoverGuided, storeGuidedReport, type GuidedCoverage, type GuidedEconomy, type GuidedIndicator,
} from "@/atlas/services/guided";

const m = messages.guidedIntake;

const keyOf = ({ id, database }: Pick<GuidedIndicator, "id" | "database">) => `${database}/${id}`;
export { keyOf as guidedSeriesKey };

function economyHints(question: string) {
  const text = ` ${question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return economyNames().filter((name) =>
    text.includes(` ${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `)
  ).slice(0, 6);
}

export function sharedYears(result: GuidedCoverage) {
  const [first = [], ...rest] = Object.values(result.years);
  return first.filter((year) => rest.every((years) => years.includes(year)));
}

function focusField(id: string) {
  document.getElementById(id)?.focus();
}

function bestIndicator(query: string, candidates: GuidedIndicator[], years: string[]) {
  const words = query.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  if (!words.length) return undefined;
  const relevant = candidates.filter(({ name }) => {
    const title = name.toLowerCase();
    return words.filter((word) => title.includes(word)).length >= Math.min(2, words.length);
  });
  if (years[0] !== years[1] && query === "gdp per capita") {
    const realIncome = relevant.find(({ id }) => id === "WB_WDI_NY_GDP_PCAP_KD");
    if (realIncome) return realIncome;
  }
  return relevant[0] ?? (candidates.length === 1 ? candidates[0] : undefined);
}

export function useGuidedIntake(initialRequest = "") {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [question, setQuestion] = useState(initialRequest);
  const [mode, setMode] = useState<"freeform" | "guided">("freeform");
  const [progress, setProgress] = useState("");
  const [missing, setMissing] = useState<{ economy: boolean; period: boolean; indicator: boolean } | null>(null);
  const [economies, setEconomies] = useState<GuidedEconomy[]>([]);
  const [indicators, setIndicators] = useState<GuidedIndicator[]>([]);
  const [suggested, setSuggested] = useState<GuidedIndicator[]>([]);
  const [indicatorQuery, setIndicatorQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [format, setFormat] = useState("country_profile");
  const [formatChosen, setFormatChosen] = useState(false);
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState("");
  const [length, setLength] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [discoveryIssue, setDiscoveryIssue] = useState(false);
  const [coverage, setCoverage] = useState<GuidedCoverage[] | null>(null);
  const lastQuestion = useRef("");
  const submission = useRef<{ signature: string; key: string } | null>(null);

  const yearValid = (year: string) => /^\d{4}$/.test(year) && Number(year) > 0;
  const period = { from: Number(from), to: Number(to) };
  const scope = {
    economies: economies.map(({ code }) => code),
    indicators: indicators.map(({ database, id }) => ({ database, id })),
    period,
  };
  const comparative = format === "comparative_analysis";
  const formatError = comparative && economies.length < 2 ? m.needsTwo : "";
  const blocked = coverage?.some((series) =>
    series.ambiguous || !Object.values(series.years).some((years) => years.length > 0) ||
    (comparative && !sharedYears(series).length)
  );

  function addEconomy(economy: GuidedEconomy) {
    setEconomies((selected) => selected.some(({ code }) => code === economy.code) ? selected : [...selected, economy]);
    setError("");
  }

  function addIndicator(indicator: GuidedIndicator) {
    setIndicators((selected) =>
      selected.some((item) => keyOf(item) === keyOf(indicator)) ? selected : [...selected, indicator]
    );
    setError("");
  }

  function chooseFormat(value: string) {
    setFormat(value);
    setFormatChosen(true);
    setError("");
  }

  async function runCoverage() {
    setPending(true);
    setError("");
    setCoverage(null);
    setProgress("Checking Data360 coverage…");
    try {
      setCoverage(await checkGuidedCoverage(scope));
    } catch {
      setError(m.coverageError);
    } finally {
      setPending(false);
      setProgress("");
    }
  }

  async function create(answers: typeof scope, type: string) {
    setProgress("Creating the report outline…");
    const personas = await apiFetch<(Intake["persona"] & Pick<Intake, "audience" | "tone" | "length">)[]>("/config/personas");
    const persona = personas.find(({ id }) => id === "researcher") ?? personas[0];
    if (!persona) throw new Error(m.outlineError);
    const input = {
      intake: {
        request: question.trim(), report_type: type, mode,
        persona: { id: persona.id, version: persona.version },
        audience: audience.trim() || persona.audience,
        tone: tone || persona.tone,
        length: length || persona.length,
        ...answers,
      },
    };
    const signature = JSON.stringify(input);
    if (submission.current?.signature !== signature) submission.current = { signature, key: crypto.randomUUID() };
    const { report_id, job_id } = await storeGuidedReport(input, submission.current.key);
    await waitForJob(job_id, (job) => setProgress(job.status === "queued"
      ? "Waiting for the outline job…" : "Creating the report outline…"));
    await router.push(reportEditorPath(report_id));
  }

  async function discover() {
    const brief = question.trim();
    setProgress("Searching Data360…");
    const result = await discoverGuided(brief, economyHints(brief));
    const places = economies.length ? economies : result.economies;
    const first = from || String(result.years[0] ?? "");
    const openEnded = result.years.length === 1 && /\bsince\s+(?:18|19|20|21)\d{2}\b/i.test(brief);
    const last = to || (openEnded ? String(Math.max(Number(first), new Date().getFullYear() - 1)) : String(result.years.at(-1) ?? ""));
    const type = formatChosen ? format : places.length > 1 && result.report_type === "country_profile"
      ? "comparative_analysis" : result.report_type;
    const match = bestIndicator(result.query, result.indicators, [first, last]);
    const series = indicators.length ? indicators : mode === "freeform" && match ? [match] : [];
    setEconomies(places);
    setFrom(first);
    setTo(last);
    setFormat(type);
    setIndicators(series);
    setIndicatorQuery(result.query);
    setSuggested(result.indicators);
    setDiscoveryIssue(result.search_issue);
    if (!result.search_issue) lastQuestion.current = brief;
    return { places, series, first, last, type };
  }

  async function next() {
    if (pending) return;
    setError("");
    if (!question.trim()) {
      setError(m.questionError);
      focusField("guided-intake-question");
      return;
    }
    setPending(true);
    try {
      if (step === 0 || mode === "freeform") {
        const needsSearch = step === 0 && question.trim() !== lastQuestion.current;
        const answers = needsSearch ? await discover() :
          { places: economies, series: indicators, first: from, last: to, type: format };
        if (mode === "guided") {
          setStep(1);
          return;
        }
        if (step === 0 && !answers.series.length && !needsSearch) {
          const match = bestIndicator(indicatorQuery, suggested, [answers.first, answers.last]);
          if (match) {
            answers.series = [match];
            setIndicators(answers.series);
          }
        }
        const needs = {
          economy: answers.places.length < (answers.type === "comparative_analysis" ? 2 : 1),
          period: !yearValid(answers.first) || !yearValid(answers.last) || Number(answers.first) > Number(answers.last),
          indicator: !answers.series.length,
        };
        if (Object.values(needs).some(Boolean)) {
          setMissing(needs);
          if (step > 0) setError("Complete the report details below.");
          setStep(1);
          return;
        }
        setMissing(null);
        await create({
          economies: answers.places.map(({ code }) => code),
          indicators: answers.series.map(({ database, id }) => ({ database, id })),
          period: { from: Number(answers.first), to: Number(answers.last) },
        }, answers.type);
        return;
      }
      if (step === 1) {
        if (!economies.length) {
          setError(m.economyRequired);
          focusField("guided-intake-economy");
          return;
        }
        if (!yearValid(from) || !yearValid(to) || period.from > period.to) {
          setError(m.yearError);
          focusField(yearValid(from) ? "guided-intake-last-year" : "guided-intake-first-year");
          return;
        }
        if (!indicators.length) {
          setError(m.indicatorRequired);
          focusField("guided-intake-indicator");
          return;
        }
        if (!formatChosen && format === "country_profile" && economies.length > 1) setFormat("comparative_analysis");
        setStep(2);
        setProgress("Checking Data360 coverage…");
        await runCoverage();
        return;
      }
      if (!formatError && !blocked && coverage !== null) await create(scope, format);
    } catch (error) {
      setError(reportError(error, m.outlineError));
    } finally {
      setPending(false);
      setProgress("");
    }
  }

  function changeMode(value: typeof mode) {
    setMode(value);
    setStep(0);
    setError("");
    setMissing(null);
  }

  function editQuestion(value: string) {
    setQuestion(value);
    setStep(0);
    setError("");
    setMissing(null);
    setEconomies([]);
    setIndicators([]);
    setSuggested([]);
    setFrom("");
    setTo("");
    setFormatChosen(false);
    setCoverage(null);
    lastQuestion.current = "";
  }

  function goTo(index: number) {
    setError("");
    setStep(index);
  }

  return {
    step, question, setQuestion: editQuestion, mode, changeMode, missing, progress, economies, addEconomy,
    removeEconomy: (code: string) => { setEconomies((items) => items.filter((item) => item.code !== code)); setError(""); },
    indicators, addIndicator,
    removeIndicator: (key: string) => { setIndicators((items) => items.filter((item) => keyOf(item) !== key)); setError(""); },
    suggested, indicatorQuery, discoveryIssue, from, setFrom, to, setTo, format, chooseFormat,
    audience, setAudience, tone, setTone, length, setLength, pending, error, coverage, blocked, formatError,
    next, goTo, runCoverage,
  };
}

export type GuidedIntakeFlow = ReturnType<typeof useGuidedIntake>;
