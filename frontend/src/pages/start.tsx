import { useRouter } from "next/router";
import { useEffect } from "react";

import { ROUTES } from "@/atlas/platform/routes";

// The "Get started" journey is out for now (owner request 2026-12-10): the New report card's guided
// mode asks its questions instead. Old links to /start land on the workspace.
export default function StartPage() {
  const router = useRouter();
  useEffect(() => {
    void router.replace(ROUTES.workspace);
  }, [router]);
  return null;
}
