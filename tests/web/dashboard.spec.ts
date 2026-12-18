import { DashboardPage } from "../../src/pages/dashboard-page.ts";
import { TestDetailPage } from "../../src/pages/test-detail-page.ts";
import { expect, test } from "../fixtures.ts";

// Read-only UI checks against the demo data on the live app. Expected values come from the read
// API, so the tests keep passing when the daily demo refresh changes names and scores.

test(
  "TC-GEN-001: Dashboard opens without signing in and shows demo projects",
  { tag: ["@P1", "@smoke"] },
  async ({ dashboard, api, context }) => {
    expect(await context.cookies()).toEqual([]);
    const projects = await api.projects();

    await dashboard.goto();

    await expect(dashboard.title).toBeVisible();
    await expect(dashboard.projectFilter.locator("option")).toHaveText(projects.map((p) => p.name));
    await expect(dashboard.rows.first()).toBeVisible();
  },
);

test("TC-DASH-011: Clicking a test opens its detail page", { tag: ["@P1", "@smoke"] }, async ({ dashboard, testDetail, api, page }) => {
  const { project, tests } = await api.projectWithTests();
  const [flakiest] = tests;
  if (!flakiest) throw new Error("projectWithTests returned no tests");
  await dashboard.goto({ project: project.slug });

  await dashboard.rowLinks.first().click();

  await expect(page).toHaveURL(TestDetailPage.pathFor(flakiest.testId));
  await expect(testDetail.name).toHaveText(flakiest.name);
});

test("TC-DASH-017: Opening a shared filter URL applies the filters", { tag: ["@P2", "@smoke"] }, async ({ dashboard, api, page, browser }) => {
  // TC-DASH-016 seeds two branches. Against the live demo data we take a real branch from the filter.
  const { project } = await api.projectWithTests();
  await dashboard.goto({ project: project.slug });
  const [branch] = await dashboard.branchOptions();
  if (!branch) throw new Error(`Project ${project.slug} has no branches`);
  await dashboard.branchFilter.selectOption(branch);
  await dashboard.applyFilters.click();
  await page.waitForURL((url) => url.searchParams.get("branch") === branch);
  await expect(dashboard.branchFilter).toHaveValue(branch);
  const sharedUrl = page.url();
  const expectedRows = await dashboard.rowLinks.allTextContents();

  const freshContext = await browser.newContext();
  const shared = new DashboardPage(await freshContext.newPage());
  await shared.gotoShared(sharedUrl);

  await expect(shared.projectFilter).toHaveValue(project.slug);
  await expect(shared.branchFilter).toHaveValue(branch);
  await expect(shared.rowLinks).toHaveText(expectedRows);
  await freshContext.close();
});
