import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Sample data and simulations live in src/development-dataworkbench/demo (R-37). Live mode must never show them, so only
// the files below may import from there: each one reaches demo code only in a branch that live mode
// does not take. A new file that needs demo code is added here on purpose, in review, never by
// accident. The live-mode test (e2e/live.spec.ts) checks the result in the browser.
const DEMO_SEAMS = [
  "src/development-dataworkbench/demo/**",
  // Fixture branches of the services: serve() never runs them in live mode.
  "src/development-dataworkbench/services/**",
  // The demo chat's branches, and its agent tab (hidden when the chat is live).
  "src/development-dataworkbench/state/chat-store.ts",
  "src/development-dataworkbench/features/chat/ChatPanel.tsx",
  // The simulated generation run, and the sample request (both off when the editor is live).
  "src/development-dataworkbench/features/editor/use-flow.ts",
  "src/development-dataworkbench/state/request-store.ts",
  // Sample data of the palette's own widget kinds; live mode offers only the API's kinds.
  "src/development-dataworkbench/registries/widget-registry.tsx",
  // FIXTURE until the step reads its questions from the intake (B3).
  "src/development-dataworkbench/features/editor/ClarifyStep.tsx",
  // The In depth screen: not reachable from any route.
  "src/development-dataworkbench/features/depth/**",
  // Tests may check demo logic directly.
  "e2e/**",
];

const DEMO_IMPORT = {
  group: ["@/development-dataworkbench/demo", "@/development-dataworkbench/demo/*", "**/demo/*", "**/demo"],
  message:
    "Sample data and simulations (src/development-dataworkbench/demo) must not reach live mode. Use the live source, or add this file to DEMO_SEAMS in eslint.config.mjs with a reason.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: DEMO_SEAMS,
    rules: { "no-restricted-imports": ["error", { patterns: [DEMO_IMPORT] }] },
  },
  globalIgnores([".next/**", ".next-live/**", ".next-api/**", "playwright-report/**", "out/**", "build/**", "next-env.d.ts", "docs/**"]),
]);

export default eslintConfig;
