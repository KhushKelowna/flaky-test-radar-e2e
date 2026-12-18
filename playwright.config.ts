import { defineConfig, devices } from "@playwright/test";

/**
 * BASE_URL defaults to the live app. Smoke tests only read from it (REQ-CI-002).
 * The regression suite runs against a local app with RADAR_REGISTER_CMD set (REQ-SEED-001).
 * CHROMIUM_PATH lets a machine with its own Chromium build skip `playwright install`.
 */
const baseURL = process.env.BASE_URL ?? "https://flaky-test-radar.vercel.app";
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests",
  globalSetup: "./tests/global-setup.ts",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
    ["junit", { outputFile: "reports/junit.xml" }],
    ["json", { outputFile: "reports/results.json" }],
  ],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    testIdAttribute: "data-testid",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
      },
    },
  ],
});
