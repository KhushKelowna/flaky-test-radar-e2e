import { seedIds, suiteName, testName, unbrokenMessage } from "../../src/data/test-data.ts";
import { AA_NORMAL_TEXT, contrastRatio } from "../../src/lib/contrast.ts";
import { dailyRuns, historyRuns, scoredTestsRuns, type SeedStatus } from "../../src/lib/seed.ts";
import { expect, test } from "../fixtures.ts";

// WCAG 2.2 AA colour contrast (REQ-DASH-007) and keyboard scrolling (REQ-DASH-010). The case names axe-core as an example tool; its
// `color-contrast` rule checks the AA ratios (4.5:1 for normal text, 3:1 for large text).

/** WCAG 2.2's width for a page that must work without scrolling in two directions, in CSS pixels. */
const NARROW = 320;

test("TC-DASH-019: Pages pass the WCAG 2.2 AA colour contrast check", { tag: ["@P2"] }, async ({ seed, api, dashboard, testDetail, audit }) => {
  // A flaky and a stable test, so the page shows scores, a red failure and a green pass.
  const project = await seed.project();
  const tests = [3, 0].map((flips) => ({ suite: suiteName(), name: testName(), flips }));
  await project.upload(scoredTestsRuns(tests, { commits: 10, branch: "main", now: new Date(), ids: seedIds() }));
  const [flakiest] = await api.projectTests(project.slug);
  if (!flakiest) throw new Error("Seeded project has no tests");

  await dashboard.goto({ project: project.slug });
  await expect(dashboard.rowLinks.first()).toBeVisible();
  expect(await audit.contrastViolations(), "home page").toEqual([]);

  await testDetail.goto(flakiest.testId);
  await expect(testDetail.latestFailureRun).toBeVisible();
  expect(await audit.contrastViolations(), "test detail page").toEqual([]);
});

test("TC-DASH-027: Home page areas that scroll sideways can be scrolled with the keyboard", { tag: ["@P2"] }, async ({ seed, dashboard, landing, audit }) => {
  const project = await seed.project();
  const tests = [3, 1].map((flips) => ({ suite: suiteName(), name: testName(), flips }));
  await project.upload(scoredTestsRuns(tests, { commits: 10, branch: "main", now: new Date(), ids: seedIds() }));
  await audit.setWidth(NARROW);

  // The specs call the dashboard the home page. The landing page previews the same list, so check both.
  for (const open of [() => dashboard.goto({ project: project.slug }), () => landing.goto()]) {
    await open();
    const areas = await audit.sidewaysScrollAreas();
    expect(areas.length).toBeGreaterThan(0);
    expect(areas.filter((area) => !area.tabStop || !area.reached || area.scrolledBy <= 0)).toEqual([]);
  }
});

test("TC-DASH-028: Test detail page areas that scroll sideways can be scrolled with the keyboard", { tag: ["@P2"] }, async ({ seed, api, testDetail, audit }) => {
  const project = await seed.project();
  const subject = { suite: suiteName(), name: testName() };
  const statuses: SeedStatus[] = [...Array<SeedStatus>(49).fill("passed"), "failed"];
  await project.upload(historyRuns(subject, statuses, { branch: "main", now: new Date(), ids: seedIds(), message: unbrokenMessage() }));
  await audit.setWidth(NARROW);

  await testDetail.goto(await api.testId(project.slug, subject));
  await expect(testDetail.results).toHaveCount(50);

  const areas = await audit.sidewaysScrollAreas();
  expect(areas.length).toBeGreaterThan(0);
  expect(areas.filter((area) => !area.tabStop || !area.reached || area.scrolledBy <= 0)).toEqual([]);
});

test("TC-DASH-032: Pages pass the WCAG 2.2 AA colour contrast check in dark mode", { tag: ["@P2"] }, async ({ seed, api, dashboard, testDetail, audit }) => {
  const project = await seed.project();
  const tests = [3, 1, 0].map((flips) => ({ suite: suiteName(), name: testName(), flips }));
  await project.upload(scoredTestsRuns(tests, { commits: 20, branch: "main", now: new Date(), ids: seedIds() }));
  const [flakiest] = await api.projectTests(project.slug);
  if (!flakiest) throw new Error("Seeded project has no tests");
  await audit.setColourScheme("dark");

  await dashboard.goto({ project: project.slug });
  await expect(dashboard.rowLinks.first()).toBeVisible();
  expect(contrastRatio(await audit.backgroundColour(), [0, 0, 0]), "the page is dark").toBeLessThan(AA_NORMAL_TEXT);
  expect(await audit.contrastViolations(), "home page").toEqual([]);

  await testDetail.goto(flakiest.testId);
  await expect(testDetail.latestFailureRun).toBeVisible();
  expect(contrastRatio(await audit.backgroundColour(), [0, 0, 0]), "the page is dark").toBeLessThan(AA_NORMAL_TEXT);
  expect(await audit.contrastViolations(), "test detail page").toEqual([]);
});

test("TC-DASH-033: Text inside the pass-rate chart has enough contrast in light and dark mode", { tag: ["@P2"] }, async ({ seed, dashboard, audit }) => {
  const twoDays = await seed.project();
  const oneDay = await seed.project();
  const options = { suite: suiteName(), branch: "main", now: new Date(), ids: seedIds() };
  await twoDays.upload(dailyRuns([{ daysAgo: 2, passed: 3 }, { daysAgo: 1, passed: 2, failed: 1 }], options));
  await oneDay.upload(dailyRuns([{ daysAgo: 1, passed: 2, failed: 1 }], options));

  for (const scheme of ["light", "dark"] as const) {
    await audit.setColourScheme(scheme);
    for (const project of [twoDays, oneDay]) {
      await dashboard.goto({ project: project.slug });
      await expect(dashboard.passRateChart).toBeVisible();
      await expect(dashboard.singleDayLabel).toHaveCount(project === oneDay ? 1 : 0);
      const texts = await audit.chartTextColours();
      expect(texts.length).toBeGreaterThan(0);
      expect(texts.filter((t) => contrastRatio(t.colour, t.background) < AA_NORMAL_TEXT), scheme).toEqual([]);
    }
  }
});
