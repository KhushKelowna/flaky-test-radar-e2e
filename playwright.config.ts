import { defineConfig, devices } from "@playwright/test";

/**
 * BASE_URL defaults to the live app. Smoke tests only read from it (REQ-CI-002).
 * The regression suite runs against a local app with RADAR_REGISTER_CMD set (REQ-SEED-001).
 * CHROMIUM_PATH lets a machine with its own Chromium build skip `playwright install`.
 */
const baseURL = process.env.BASE_URL ?? "https://flaky-test-radar.vercel.app";
const isCI = Boolean(process.env.CI);
const chromium = {
  ...devices["Desktop Chrome"],
  launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
};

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
      testIgnore: ["mobile/**", "last/**"],
      use: chromium,
    },
    // Tests that change data other tests read, so they start when those are done (REQ-SEED-008).
    {
      name: "demo-refresh",
      testMatch: "last/**/*.spec.ts",
      dependencies: ["chromium"],
      use: chromium,
    },
    // Appium tests of the Expo app on an Android emulator (REQ-MOB-E2E-001). They need Appium and
    // ANDROID_APP, so CI runs them in their own workflow with `--project android`.
    {
      name: "android",
      testMatch: "mobile/**/*.spec.ts",
      timeout: 240_000,
      retries: isCI ? 1 : 0,
      use: chromium,
    },
  ],
});
