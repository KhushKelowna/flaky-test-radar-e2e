import { sharedControlIds } from "../../src/data/test-data.ts";
import { expect, test } from "./fixtures.ts";

// Appium tests of the Expo app on an Android emulator (REQ-MOB-E2E). The app reads the live app's
// read API, so expected values come from that API, like the web smoke tests. They only read.

test("TC-MOB-001: App lists the flakiest tests for the chosen project", { tag: ["@P1", "@mobile"] }, async ({ api, flakyList }) => {
  // The case names demo-shop; the live demo data names projects differently, so we take the first
  // project that has tests from the read API.
  const { project, tests } = await api.projectWithTests();
  await flakyList.waitForList();

  await flakyList.selectProject(project.slug);
  await flakyList.waitForFirstRow(tests[0]?.testId ?? "");

  const shown = await flakyList.visibleTestIds();
  expect(shown.length).toBeGreaterThan(0);
  expect(shown).toEqual(tests.slice(0, shown.length).map((t) => t.testId));
  const scores = tests.slice(0, shown.length).flatMap((t) => (t.score === null ? [] : [t.score]));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
});

test("TC-MOB-002: Choosing another project replaces the list", { tag: ["@P2", "@mobile"] }, async ({ api, flakyList }) => {
  // The case names demo-shop and demo-blog; we take the first two live projects that have tests.
  const withTests = [];
  for (const project of await api.projects()) {
    const tests = await api.projectTests(project.slug);
    if (tests.length > 0) withTests.push({ project, tests });
  }
  const [first, second] = withTests;
  if (!first || !second) throw new Error("The live app needs two projects with tests for TC-MOB-002");
  await flakyList.waitForList();
  await flakyList.selectProject(first.project.slug);
  await flakyList.waitForFirstRow(first.tests[0]?.testId ?? "");

  await flakyList.selectProject(second.project.slug);
  await flakyList.waitForFirstRow(second.tests[0]?.testId ?? "");

  const secondIds = new Set(second.tests.map((t) => t.testId));
  const shown = await flakyList.visibleTestIds();
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.filter((id) => !secondIds.has(id))).toEqual([]);
});

test(
  "TC-MOB-004: Tapping a test shows its score, label, strip and latest failure",
  { tag: ["@P1", "@mobile"] },
  async ({ api, flakyList, testDetailScreen }) => {
    const { project, tests } = await api.projectWithTests();
    const failed = tests.find((t) => t.lastFailureAt !== null && t.label !== null);
    if (!failed) throw new Error(`Project ${project.slug} has no scored test that has failed`);
    const detail = await api.testDetail(failed.testId);
    await flakyList.waitForList();
    await flakyList.selectProject(project.slug);

    await flakyList.openTest(failed.testId);
    await testDetailScreen.waitForLoaded();

    expect(await testDetailScreen.name.getText()).toBe(detail.name);
    expect(await testDetailScreen.score.getText()).toMatch(/^\d+%$/);
    expect(await testDetailScreen.showsText(detail.score.label ?? "")).toBe(true);
    await expect.poll(() => testDetailScreen.resultStrip.isDisplayed()).toBe(true);
    expect(await testDetailScreen.results.length).toBe(detail.history.length);
    await expect.poll(() => testDetailScreen.latestFailureRun.isDisplayed()).toBe(true);
    // A card is a View, which has no text on Android, so look for the message's own text.
    await expect(testDetailScreen.latestFailure.isDisplayed()).resolves.toBe(true);
    expect(await testDetailScreen.showsText(detail.latestFailure?.message ?? "No failure message.")).toBe(true);
  },
);

test(
  "TC-MOB-008: Mobile accessibility identifiers match the web data-testid values",
  { tag: ["@P2", "@mobile"] },
  async ({ api, flakyList, testDetailScreen, dashboard, testDetail, audit }) => {
    // REQ-MOB-004 names no mapping, so the controls on both are the list in sharedControlIds.
    const { project, tests } = await api.projectWithTests();
    const failed = tests.find((t) => t.lastFailureAt !== null);
    if (!failed) throw new Error(`Project ${project.slug} has no test that has failed`);

    await dashboard.goto({ project: project.slug });
    const webList = await audit.testIds();
    await testDetail.goto(failed.testId);
    const webDetail = await audit.testIds();

    await flakyList.waitForList();
    await flakyList.selectProject(project.slug);
    const mobileList = await flakyList.testIds();
    await flakyList.openTest(failed.testId);
    await testDetailScreen.waitForLoaded();
    // Android lists only what is on screen, so read the ids before and after scrolling down.
    const detailTop = await testDetailScreen.testIds();
    await testDetailScreen.latestFailureRun.waitForDisplayed();
    const mobileDetail = [...new Set([...detailTop, ...(await testDetailScreen.testIds())])];

    for (const id of sharedControlIds.list) {
      expect.soft(webList, `web home page has ${id}`).toContain(id);
      expect.soft(mobileList, `mobile list screen has ${id}`).toContain(id);
    }
    for (const id of sharedControlIds.detail) {
      expect.soft(webDetail, `web detail page has ${id}`).toContain(id);
      expect.soft(mobileDetail, `mobile detail screen has ${id}`).toContain(id);
    }
  },
);
