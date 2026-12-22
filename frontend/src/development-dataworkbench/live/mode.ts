import { isLive } from "@/development-dataworkbench/services/config";

// The services the editor calls. The editor uses the API only when every one of them is live, so a
// partial NEXT_PUBLIC_API_LIVE leaves it on its own simulation.
const SERVICES = ["catalog", "intake", "reports", "pages", "widgets", "jobs", "evidence", "versions"] as const;

export const LIVE = SERVICES.every((service) => isLive(service));
