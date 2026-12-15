import { useRef, useState, type FormEvent } from "react";
import {
  Building2,
  HandCoins,
  Handshake,
  Landmark,
  Newspaper,
  Users,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { ROLES, type RoleId } from "@/development-dataworkbench/domain/journey";
import { messages } from "@/development-dataworkbench/platform/messages";
import { useJourneyStore } from "@/development-dataworkbench/state/journey-store";

import { JourneyFooter, JourneyForm, JourneyHeading } from "./JourneyParts";

const m = messages.journey;

const ROLE_ICONS: Record<RoleId, LucideIcon> = {
  "ida-deputy": HandCoins,
  "client-government": Landmark,
  "wbg-board": Users,
  "co-financier": Handshake,
  "civil-society": Newspaper,
  "wbg-staff": Building2,
};

// Step 1: the person's name, then their role as cards (radio inputs underneath, so arrow keys move
// between them, R-21). A chosen card has a navy border, a tick and a tinted icon, not colour alone
// (R-20). Both are needed to continue; each error is tied to its field and focus moves to it.
export function StepYou() {
  const answers = useJourneyStore((state) => state.answers);
  const set = useJourneyStore((state) => state.set);
  const setStep = useJourneyStore((state) => state.setStep);
  const revisiting = useJourneyStore((state) => state.revisiting);
  const keepLens = useJourneyStore((state) => state.keepLens);
  const [errors, setErrors] = useState({ name: false, role: false });
  const nameRef = useRef<HTMLInputElement>(null);
  const roleRef = useRef<HTMLFieldSetElement>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = {
      name: answers.name.trim() === "",
      role: answers.roleId === null,
    };
    setErrors(next);
    if (next.name) return nameRef.current?.focus();
    if (next.role) return roleRef.current?.querySelector("input")?.focus();
    setStep(2);
  }

  return (
    <JourneyForm
      onSubmit={submit}
      className="gap-4 sm:gap-5"
      footer={
        // Only after "Change my lens" in step 4: go straight back with every answer kept.
        <JourneyFooter
          secondary={
            revisiting
              ? {
                  label: m.keepLens,
                  onClick: keepLens,
                  icon: <Undo2 aria-hidden />,
                }
              : undefined
          }
        />
      }
    >
      <div className="flex flex-col gap-3">
        <JourneyHeading>
          <label htmlFor="journey-name">{m.nameLabel}</label>
        </JourneyHeading>
        <input
          id="journey-name"
          ref={nameRef}
          type="text"
          autoComplete="given-name"
          placeholder={m.namePlaceholder}
          value={answers.name}
          onChange={(event) => {
            set("name", event.target.value);
            if (errors.name && event.target.value.trim())
              setErrors((e) => ({ ...e, name: false }));
          }}
          aria-invalid={errors.name || undefined}
          aria-describedby={errors.name ? "journey-name-error" : undefined}
          className={cn(
            "h-12 w-full max-w-md rounded-xl border bg-card px-4 text-base text-ink placeholder:text-ink-muted",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
            errors.name ? "border-error" : "border-line-strong",
          )}
        />
        {errors.name ? (
          <p
            id="journey-name-error"
            className="text-sm font-semibold text-error"
          >
            {m.nameError}
          </p>
        ) : null}
      </div>

      <fieldset
        ref={roleRef}
        aria-describedby={errors.role ? "journey-role-error" : undefined}
        className="flex min-w-0 flex-col gap-2"
      >
        <legend className="mb-2 text-xs font-semibold tracking-[0.08em] text-ink-muted uppercase">
          {m.roleLegend}
        </legend>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
          {ROLES.map((role) => {
            const Icon = ROLE_ICONS[role.id];
            const checked = answers.roleId === role.id;
            return (
              <label key={role.id} className="relative flex">
                <input
                  type="radio"
                  name="journey-role"
                  value={role.id}
                  checked={checked}
                  onChange={() => {
                    set("roleId", role.id);
                    setErrors((e) => ({ ...e, role: false }));
                  }}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-3 rounded-2xl border-2 p-3 transition-colors sm:p-4",
                    "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-focus-visible:outline-solid",
                    checked
                      ? "border-chosen bg-card"
                      : "border-transparent bg-tint hover:border-line-strong/40",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl",
                      checked ? "bg-chosen text-white" : "bg-card text-primary",
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-base leading-snug font-extrabold tracking-[-0.01em] text-ink-heading">
                      {role.label}
                    </span>
                    <span className="text-sm leading-snug text-ink-muted">
                      {role.description}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2",
                      checked ? "border-chosen bg-chosen" : "border-line-strong",
                    )}
                  >
                    {checked ? (
                      <span className="size-2 rounded-full bg-white" />
                    ) : null}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {errors.role ? (
          <p
            id="journey-role-error"
            className="text-sm font-semibold text-error"
          >
            {m.roleError}
          </p>
        ) : null}
      </fieldset>
    </JourneyForm>
  );
}
