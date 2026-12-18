import { startAndroidSession } from "../../src/mobile/android.ts";
import { FlakyListScreen } from "../../src/pages/mobile/flaky-list-screen.ts";
import { TestDetailScreen } from "../../src/pages/mobile/test-detail-screen.ts";
import { test as base } from "../fixtures.ts";

interface MobileFixtures {
  flakyList: FlakyListScreen;
  testDetailScreen: TestDetailScreen;
}

/**
 * Mobile tests drive the Expo app on an Android emulator through Appium (REQ-MOB-E2E-001), with
 * the same read API and web page objects as the web tests. Each test gets a fresh app install.
 */
export const test = base.extend<MobileFixtures & { driver: Awaited<ReturnType<typeof startAndroidSession>> }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures must destructure their first argument.
  driver: async ({}, use) => {
    const driver = await startAndroidSession();
    try {
      await use(driver);
    } finally {
      await driver.deleteSession();
    }
  },
  flakyList: async ({ driver }, use) => {
    await use(new FlakyListScreen(driver));
  },
  testDetailScreen: async ({ driver }, use) => {
    await use(new TestDetailScreen(driver));
  },
});

export { expect } from "../fixtures.ts";
