import { seedIds, suiteName, testName } from "../../src/data/test-data.ts";
import { scoredTestsRuns } from "../../src/lib/seed.ts";
import { expect, test } from "../fixtures.ts";

// WCAG 2.2 AA colour contrast (REQ-DASH-007). The case names axe-core as an example tool; its
// `color-contrast` rule checks the AA ratios (4.5:1 for normal text, 3:1 for large text).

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
