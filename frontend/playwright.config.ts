import { defineConfig, devices } from "@playwright/test";

// The tests drive the simulated app (API off) as the demo user. Sign-in is bypassed only in
// development builds, so they run against `next dev`: a server already on port 3000 is used, and one
// is started otherwise.
export default defineConfig({
  testDir: "./e2e",
  // The live-mode suite has its own servers: npm run test:e2e:live (playwright.live.config.ts).
  testIgnore: "live.spec.ts",
  fullyParallel: true,
  // One approved copy for every system.
  snapshotPathTemplate: "{testDir}/approved/{arg}{ext}",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    viewport: { width: 1440, height: 900 },
    contextOptions: { reducedMotion: "reduce" },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/home",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { NEXT_PUBLIC_AUTH_BYPASS: "true", NEXT_PUBLIC_API_LIVE: "false", NEXT_PUBLIC_MAPBOX_TOKEN: "" },
  },
});
