import { useRouter } from "next/router";
import { GuidedIntake } from "./GuidedIntake";

export function GuidedScreen() {
  const router = useRouter();
  if (!router.isReady) return null;
  const request = typeof router.query.request === "string" ? router.query.request.slice(0, 2000) : "";
  return <GuidedIntake initialRequest={request} />;
}
