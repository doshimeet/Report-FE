import { ArrowLeft, ArrowRight, ChevronRight, FileText, ListChecks, PenLine } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";

import { reportEditorPath, ROUTES } from "@/atlas/platform/routes";
import { createEmptyCanvas, reportError } from "@/atlas/services/report-document";

import { StudioBrand, StudioButton } from "../report-studio/StudioChrome";
import styles from "../report-studio/studio.module.css";
import { GuidedDetails } from "./GuidedDetails";
import { IntakeReview } from "./IntakeReview";
import { useGuidedIntake } from "./use-guided-intake";
import intakeStyles from "./guided-intake.module.css";

const examples = [
  ["Income per person", "Show trends in GDP per capita in Kenya from 2019 to 2023."],
  ["Electricity access", "Compare access to electricity in Kenya and Ghana from 2015 to 2022."],
  ["Life expectancy", "Show trends in life expectancy in Japan from 2000 to 2022."],
];

const stages = {
  request: {
    title: "Create a report", label: "Request", action: "Create",
    summary: "Describe what you want your report to cover.",
  },
  details: {
    title: "Confirm report details", label: "Details", action: "Review data",
    summary: "Check the details from your request and add any missing information.",
  },
  review: {
    title: "Review your report plan", label: "Review", action: "Generate outline",
    summary: "Check the proposed outline and available data before you generate.",
  },
} as const;

export function GuidedIntake({ initialRequest }: { initialRequest?: string }) {
  const router = useRouter();
  const flow = useGuidedIntake(initialRequest);
  const [blank, setBlank] = useState(false);
  const [blankError, setBlankError] = useState("");
  const { stage, mode, pending, error } = flow;
  const previousStage = useRef(stage);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (previousStage.current === stage) return;
    previousStage.current = stage;
    if (stage === "request") question.current?.focus();
    else heading.current?.focus();
  }, [stage]);

  async function openBlank() {
    setBlank(true);
    setBlankError("");
    try {
      const report = await createEmptyCanvas();
      await router.push(reportEditorPath(report.id));
    } catch (error) {
      setBlankError(reportError(error, "The blank canvas could not open. Try again."));
    } finally {
      setBlank(false);
    }
  }

  const guided = mode === "guided";
  const atRequest = stage === "request";
  const blocked = pending || blank || (stage === "review" && !flow.canCreate);
  const currentStage = stages[stage];

  return (
    <div className={styles.studio}>
      <StudioBrand />
      <main id="main" className={styles.intake}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href={ROUTES.reports}>Reports</Link><ChevronRight size={13} aria-hidden /><span>New report</span>
        </nav>
        <div className={styles.intakeIntro}>
          <div>
            <h1 ref={heading} tabIndex={-1}>{currentStage.title}</h1>
            <p>{currentStage.summary}</p>
          </div>
          {atRequest && <StudioButton disabled={pending || blank} onClick={() => void openBlank()}>
            {blank ? "Opening canvas…" : "Start with a blank canvas"}
          </StudioButton>}
        </div>
        {atRequest && blankError && <p className={styles.error} role="alert">{blankError}</p>}
        <form className={styles.intakeForm} onSubmit={(event) => { event.preventDefault(); if (!blocked) void flow.next(); }}>
          <div className={styles.intakeFormHead}>
            {atRequest ? (
              <div role="group" aria-label="Request mode" className={styles.segmented}>
                <button type="button" aria-pressed={!guided} disabled={pending || blank}
                  onClick={() => flow.changeMode("freeform")}><PenLine size={15} aria-hidden />Freeform</button>
                <button type="button" aria-pressed={guided} disabled={pending || blank}
                  onClick={() => flow.changeMode("guided")}><ListChecks size={16} aria-hidden />Guided</button>
              </div>
            ) : <ol className={intakeStyles.steps} aria-label="Report creation progress">
              {(["request", ...(guided ? ["details"] as const : []), "review"] as const).map((step, index) => (
                <li key={step} aria-current={stage === step ? "step" : undefined}>
                  {index > 0 && <ChevronRight size={13} aria-hidden />}
                  {stages[step].label}
                </li>
              ))}
            </ol>}
          </div>
          <div className={styles.intakeBody}>
            {atRequest && (
              <>
                <label htmlFor="guided-intake-question">What report do you want to create?</label>
                <textarea id="guided-intake-question" ref={question} value={flow.question}
                  onChange={(event) => flow.setQuestion(event.target.value)}
                  maxLength={2000} rows={5} disabled={pending || blank} aria-required="true"
                  placeholder="For example, show trends in GDP per capita in Kenya from 2019 to 2023." />
                {!flow.question.trim() && <div className={styles.examples}>
                  <span>Try an example</span>
                  {examples.map(([name, text]) => (
                    <button key={name} type="button" disabled={pending || blank} onClick={() => flow.setQuestion(text)}>
                      {name}<ArrowRight size={13} aria-hidden />
                    </button>
                  ))}
                </div>}
              </>
            )}
            {stage === "details" && <GuidedDetails flow={flow} />}
            {stage === "review" && <IntakeReview flow={flow} />}
            {error && <p className={styles.error} role="alert">{error}</p>}
          </div>
          <div className={styles.intakeFooter}>
            <div className={intakeStyles.footerSecondary}>
              {!atRequest && <>
                {guided && stage === "review" && <StudioButton onClick={() => flow.goTo("details")} icon={ArrowLeft}
                  disabled={pending}>Edit details</StudioButton>}
                <StudioButton onClick={() => flow.goTo("request")} icon={guided && stage === "review" ? undefined : ArrowLeft}
                  disabled={pending}>Edit request</StudioButton>
              </>}
              <span role="status">
                {pending ? <span className={styles.running}>{flow.progress}</span> :
                  atRequest && <span className={styles.subtle}><FileText size={15} aria-hidden />{guided ? "Confirm details after Create" : "Review your request after Create"}</span>}
              </span>
            </div>
            <StudioButton type="submit" primary icon={ArrowRight} disabled={blocked}>{currentStage.action}</StudioButton>
          </div>
        </form>
      </main>
    </div>
  );
}
