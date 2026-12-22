import { useCallback, useRef, useState } from "react";

import { LIVE } from "@/development-dataworkbench/live/mode";
import { correctTexts } from "@/development-dataworkbench/services";
import { useRequestStore } from "@/development-dataworkbench/state/request-store";

/** The answers a person types in their own words. The other ones are chosen from lists. */
export type TypedField = "request" | "role" | "audience";
/** What was typed, and what stands in its place. */
export interface Correction {
  field: TypedField;
  before: string;
  after: string;
}

/** The longest wait, in milliseconds. The API gives the model a little less. PROPOSED (R-35). */
const LONGEST = 14_000;

const textOf = (field: TypedField) => useRequestStore.getState().answers[field] ?? "";

/**
 * Has the AI model correct the spelling of the typed answers (owner request 2026-12-21). With no model, or
 * no answer from it, the texts stay as they are and the flow goes on. A correction is in the field at once,
 * is shown, and can be taken back; a text the person took back is not corrected again.
 */
export function useCorrection() {
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [checking, setChecking] = useState(false);
  /** The type of report the model read the request as, and the words it read. */
  const [readAs, setReadAs] = useState<{ request: string; type: string } | null>(null);
  /** The texts that need no other look: corrected ones, right ones, and ones the person wants as they are. */
  const settled = useRef(new Set<string>());

  /** True when one of the fields holds a text the model has not read. */
  const needed = useCallback(
    (fields: readonly TypedField[]) => LIVE && fields.some((field) => textOf(field).trim() !== "" && !settled.current.has(textOf(field))),
    []
  );

  /** False when the request turned out to ask for something other than a data report. */
  const correct = useCallback(async (fields: readonly TypedField[]): Promise<boolean> => {
    const asked = fields.filter((field) => textOf(field).trim() !== "" && !settled.current.has(textOf(field)));
    if (!LIVE || asked.length === 0) return true;
    const texts = Object.fromEntries(asked.map((field) => [field, textOf(field)]));
    setChecking(true);
    try {
      const reply = await correctTexts(texts, AbortSignal.timeout(LONGEST));
      // With no model nothing was read, so a later try, once there is one, asks again.
      if (!reply.available) return true;
      // The request stays as it was typed, so that the person sees what is refused.
      if (reply.on_topic === false && asked.includes("request")) return false;
      if (asked.includes("request") && reply.report_type) {
        setReadAs({ request: reply.texts.request ?? texts.request, type: reply.report_type.replace(/_/g, "-") });
      }
      const made: Correction[] = [];
      for (const field of asked) {
        const before = texts[field];
        const after = reply.texts[field] ?? before;
        settled.current.add(after);
        // Typed on while it was read: what is there now stays.
        if (after === before || textOf(field) !== before) continue;
        useRequestStore.getState().setAnswer(field, after);
        made.push({ field, before, after });
      }
      if (made.length > 0) setCorrections((held) => [...held.filter((one) => !made.some((next) => next.field === one.field)), ...made]);
    } catch {
      // The check is a help, never a condition: the flow goes on with what was typed.
    } finally {
      setChecking(false);
    }
    return true;
  }, []);

  /** Puts the person's own words back. */
  const undo = useCallback(
    (field: TypedField) => {
      const one = corrections.find((entry) => entry.field === field);
      if (!one) return;
      settled.current.add(one.before);
      useRequestStore.getState().setAnswer(field, one.before);
      setCorrections((held) => held.filter((entry) => entry.field !== field));
    },
    [corrections]
  );

  /** The person edited the field, so what was said of it no longer holds. */
  const forget = useCallback((field: string) => setCorrections((held) => (held.some((one) => one.field === field) ? held.filter((one) => one.field !== field) : held)), []);

  return { corrections, checking, readAs, needed, correct, undo, forget };
}
