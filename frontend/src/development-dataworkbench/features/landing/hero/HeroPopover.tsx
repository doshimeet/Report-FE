import { Check, X } from "lucide-react";
import Link from "next/link";
import type { RefObject } from "react";

import { messages } from "@/development-dataworkbench/platform/messages";
import { Button } from "@/components/ui/button";
import { useIsSignedIn } from "@/development-dataworkbench/state/session-store";
import { ClaimValue } from "@/components/ui/claim-value";

import { formatDate, formatYear } from "./hero-format";
import type { HeroClaim } from "./hero-fixtures";
import styles from "./hero.module.css";
import { ROUTES } from "@/development-dataworkbench/platform/routes";

const m = messages.landing.hero;

// Non-modal micro-popover with the claim details. Focus moves to the close button on open and
// returns to the badge on close; Esc closes (both owned by useHero). Partial against R-05: the
// full evidence drawer is not part of the hero.
export function HeroPopover({
  claim,
  indicator,
  source,
  retrievedAt,
  closeRef,
  onClose,
}: {
  claim: HeroClaim;
  indicator: string;
  source: string;
  retrievedAt: string;
  closeRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const signedIn = useIsSignedIn();
  return (
    <div
      role="dialog"
      aria-label={m.evidenceTitle}
      className={`${styles.pop} flex flex-col gap-2.5 rounded-[var(--hero-radius-widget)] border border-border bg-popover p-4 text-popover-foreground`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-success/40 px-2.5 py-1 text-xs font-semibold text-accent-foreground">
          <Check aria-hidden className="size-3.5 text-success" strokeWidth={3} />
          {m.verified}
        </span>
        <Button ref={closeRef} type="button" variant="ghost" size="icon-sm" aria-label={m.evidenceClose} onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>
      <dl className="grid grid-cols-[84px_1fr] gap-x-2.5 gap-y-1.5 text-xs">
        <dt className="font-medium text-muted-foreground uppercase">{m.fieldValue}</dt>
        <dd className="font-medium">
          <ClaimValue value={claim.value} format="percent" verdict={claim.verdict} />
        </dd>
        <dt className="font-medium text-muted-foreground uppercase">{m.fieldIndicator}</dt>
        <dd className="font-medium">{indicator}</dd>
        <dt className="font-medium text-muted-foreground uppercase">{m.fieldEconomy}</dt>
        <dd className="font-medium">{claim.economy}</dd>
        <dt className="font-medium text-muted-foreground uppercase">{m.fieldPeriod}</dt>
        <dd className="font-medium">{formatYear(claim.year)}</dd>
        <dt className="font-medium text-muted-foreground uppercase">{m.fieldSource}</dt>
        <dd className="font-medium">{source}</dd>
        <dt className="font-medium text-muted-foreground uppercase">{m.fieldRetrieved}</dt>
        <dd className="font-medium">{formatDate(retrievedAt)}</dd>
      </dl>
      <p className="text-xs text-muted-foreground">{m.evidenceMeaning}</p>
      {signedIn ? (
        <Link
          href={ROUTES.workspace}
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-sm text-xs font-semibold text-primary outline-none hover:underline focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {m.inspectWorkspace}
        </Link>
      ) : null}
    </div>
  );
}
