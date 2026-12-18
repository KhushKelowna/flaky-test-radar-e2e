import { test as base } from "@playwright/test";
import { ReadApi } from "../src/api/read-api.ts";
import { DashboardPage } from "../src/pages/dashboard-page.ts";
import { TestDetailPage } from "../src/pages/test-detail-page.ts";

interface Fixtures {
  api: ReadApi;
  dashboard: DashboardPage;
  testDetail: TestDetailPage;
}

/** Tests get page objects and the read API client as fixtures, never raw locators (REQ-GUARD-004). */
export const test = base.extend<Fixtures>({
  api: async ({ request }, use) => {
    await use(new ReadApi(request));
  },
  dashboard: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
  testDetail: async ({ page }, use) => {
    await use(new TestDetailPage(page));
  },
});

export { expect } from "@playwright/test";
