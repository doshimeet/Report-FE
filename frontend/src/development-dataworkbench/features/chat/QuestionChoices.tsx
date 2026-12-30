import { useState } from "react";

import type { RequestQuestion } from "@/development-dataworkbench/domain/report-plan";
import { MultiChips } from "@/development-dataworkbench/features/editor/MultiChips";
import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";

import { FOCUS } from "./styles";

const p = messages.chatPage.plan;

// Presentational (R-27). The suggested answers under a question of the chat (owner request
// 2026-12-12): several economies or indicators can be chosen and sent together; a period is one
// choice, so pressing it sends it. Typing an answer works as well.
export function QuestionChoices({
  question,
  onAnswer,
}: {
  question: RequestQuestion;
  onAnswer: (text: string) => void;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  return (
    <div className="mt-1 flex flex-col gap-3">
      {question.topic === "period" ? (
        <div role="group" aria-label={p.suggestionsLabel} className="flex flex-wrap gap-2">
          {question.suggestions.map((period) => (
            <Button
              key={period}
              type="button"
              variant="outline"
              className={`h-8 rounded-button bg-card px-3 text-[0.8125rem] pointer-coarse:h-11 ${FOCUS}`}
              onClick={() => onAnswer(period)}
            >
              {period}
            </Button>
          ))}
        </div>
      ) : (
        <MultiChips legend={p.suggestionsLabel} options={question.suggestions} value={chosen} onChange={setChosen} />
      )}
      <div className="flex flex-wrap gap-2">
        {question.topic === "period" ? null : (
          <Button
            type="button"
            className={`h-8 rounded-button px-3 text-[0.8125rem] pointer-coarse:h-11 font-bold ${FOCUS}`}
            disabled={chosen.length === 0}
            onClick={() => onAnswer(chosen.join(", "))}
          >
            {p.submitAnswer}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          className={`h-8 rounded-button bg-card px-3 text-[0.8125rem] pointer-coarse:h-11 ${FOCUS}`}
          onClick={() => onAnswer(p.chooseForMe)}
        >
          {p.chooseForMe}
        </Button>
      </div>
    </div>
  );
}
