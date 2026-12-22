// What the viewer asks of the product it is shown in. The viewer calls no API and keeps no state of its own,
// so each product passes these in.

import { createContext, useContext } from "react";

import type { ClaimEvidence, ClaimVerdict } from "@/components/ui/claim-value";
import { messages } from "@/development-dataworkbench/platform/messages";
import type { Mark } from "@/development-dataworkbench/services";

export interface ViewerHost {
  /** The bytes of a picture in the product. */
  loadImage: (imageId: string) => Promise<Blob>;
  /** Opens the evidence of a verified number. Absent: numbers show without a button. */
  openClaim?: (claimId: string, widgetId: string) => void;
}

const HostContext = createContext<ViewerHost>({
  loadImage: () => Promise.reject(new Error("No loadImage was given to the viewer")),
});

export const ViewerHostProvider = HostContext.Provider;
export const useViewerHost = () => useContext(HostContext);

interface ClaimProps {
  display?: string;
  verdict?: ClaimVerdict;
  evidence?: ClaimEvidence;
  failedLabel?: string;
}

/** What a designed widget passes to ClaimValue for a number the API made: its text as the API shows it, its
 *  verdict, and the button that opens its evidence. Nothing for a sample number. */
export function useClaimProps(widgetId: string): (mark: Mark | undefined) => ClaimProps {
  const { openClaim } = useViewerHost();
  return (mark) => {
    if (!mark) return {};
    return {
      display: mark.display,
      verdict: mark.verified ? "verified" : "failed",
      failedLabel: messages.live.notVerified,
      evidence: openClaim && {
        getLabel: () => messages.live.openClaim(mark.display),
        onOpen: () => openClaim(mark.claim, widgetId),
      },
    };
  };
}
