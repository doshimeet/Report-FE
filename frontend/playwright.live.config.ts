import { defineConfig, devices } from "@playwright/test";

// The live-mode suite (e2e/live.spec.ts): the app built with NEXT_PUBLIC_DATA_MODE=live, talking to
// the mock API in e2e/live/mock-api.mjs. It checks what the API-connected build shows, above all
// that it never shows sample data. Its servers use their own ports and build folder, so it can run
// beside `npm run dev` and the usual suite. Run: npm run test:e2e:live
const APP = 3100;
const API = 8788;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "live.spec.ts",
  // One mock holds the data, so the tests take turns.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${APP}`,
    viewport: { width: 1440, height: 900 },
    contextOptions: { reducedMotion: "reduce" },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [{ name: "live", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: "node e2e/live/mock-api.mjs",
      url: `http://localhost:${API}/api/v1/me`,
      reuseExistingServer: !process.env.CI,
      env: { MOCK_PORT: String(API) },
    },
    {
      command: `npx next dev -p ${APP}`,
      url: `http://localhost:${APP}/home`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        NEXT_DIST_DIR: ".next-live",
        NEXT_PUBLIC_DATA_MODE: "live",
        NEXT_PUBLIC_AUTH_BYPASS: "true",
        // No map loads on the Mapbox account from tests.
        NEXT_PUBLIC_MAPBOX_TOKEN: "",
        NEXT_PUBLIC_API_BASE_URL: `http://localhost:${API}/api/v1`,
      },
    },
  ],
});
