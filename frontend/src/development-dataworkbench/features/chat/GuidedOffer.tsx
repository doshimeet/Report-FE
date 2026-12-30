import Link from "next/link";

import { messages } from "@/development-dataworkbench/platform/messages";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

import { FOCUS } from "./styles";

const m = messages.guidedFlow.offer;
const ACTION = `rounded-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover ${FOCUS}`;

/** One line in a chat with no messages yet: the same report can be made question by question (owner request
 *  2026-12-29). On the canvas `onStart` takes the open report along. */
export function GuidedOffer({ onStart }: { onStart?: () => void }) {
  return (
    <p className="text-sm text-ink-muted">
      {m.question}{" "}
      {onStart ? (
        <button type="button" onClick={onStart} className={ACTION}>
          {m.action}
        </button>
      ) : (
        <Link href={ROUTES.guided} className={ACTION}>
          {m.action}
        </Link>
      )}
    </p>
  );
}
