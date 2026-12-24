import { branchName, seedIds, suiteName, testName } from "../../src/data/test-data.ts";
import { historyRuns, scoredTestsRuns } from "../../src/lib/seed.ts";
import { expect, test } from "../fixtures.ts";

// Top 10 flaky tests (REQ-DASH-002), filters (REQ-DASH-005) and empty states (REQ-DASH-006).
// Scores are seeded as flips / 20 commits, so 1 flip = 5%.

const COMMITS = 20;
const scored = (flips: number) => ({ suite: suiteName(), name: testName(), flips });

test("TC-DASH-007: Top list shows the 10 highest-scoring of 11 tests in order", { tag: ["@P1"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  const tests = Array.from({ length: 11 }, (_, i) => scored(i + 1)); // 5%, 10%, ... 55%
  await project.upload(scoredTestsRuns(tests, { commits: COMMITS, branch: "main", now: new Date(), ids: seedIds() }));

  await dashboard.goto({ project: project.slug });

  const rows = await dashboard.readRows();
  expect(rows).toHaveLength(10);
  expect(rows[0]?.score).toBe("55%");
  expect(rows[9]?.score).toBe("10%");
  expect(rows.map((r) => r.score)).toEqual(["55%", "50%", "45%", "40%", "35%", "30%", "25%", "20%", "15%", "10%"]);
  expect(rows.map((r) => r.name)).not.toContain(tests[0]?.name);
});

test("TC-DASH-008: Each top-list row shows score, label and last failure date", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  // Adapted: the local app has no demo data, so we seed a project with scored tests instead.
  const project = await seed.project();
  await project.upload(scoredTestsRuns([scored(4), scored(1), scored(0)], { commits: COMMITS, branch: "main", now: new Date(), ids: seedIds() }));

  await dashboard.goto({ project: project.slug });

  const rows = await dashboard.readRows();
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row.score).toMatch(/^\d{1,3}%$/);
    expect(row.label).toMatch(/^(Flaky|Watch|Stable)$/);
    expect(row.lastFailure).toMatch(/^(\d{4}-\d{2}-\d{2}|None)$/);
  }
  expect(rows.filter((r) => r.score !== "0%").every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.lastFailure))).toBe(true);
});

test("TC-DASH-009: Top list with fewer than 10 scored tests shows all of them", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  await project.upload(scoredTestsRuns([scored(3), scored(2), scored(1)], { commits: COMMITS, branch: "main", now: new Date(), ids: seedIds() }));

  await dashboard.goto({ project: project.slug });

  await expect(dashboard.rows).toHaveCount(3);
});

test("TC-DASH-010: Tests with Not enough data are left out of the top list", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  const now = new Date();
  const ids = seedIds();
  const unscored = { suite: suiteName(), name: testName() };
  await project.upload(scoredTestsRuns([scored(2), scored(1)], { commits: COMMITS, branch: "main", now, ids }));
  await project.upload(historyRuns(unscored, ["passed", "failed", "passed"], { branch: "main", now, ids }));

  await dashboard.goto({ project: project.slug });

  const rows = await dashboard.readRows();
  expect(rows).toHaveLength(2);
  expect(rows.map((r) => r.name)).not.toContain(unscored.name);
});

test("TC-DASH-020: Test with 5 results but no repeated commit is left out of the top list", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  const now = new Date();
  const ids = seedIds();
  const withScore = scored(2);
  const unscored = { suite: suiteName(), name: testName() };
  await project.upload(scoredTestsRuns([withScore], { commits: COMMITS, branch: "main", now, ids }));
  await project.upload(historyRuns(unscored, ["passed", "passed", "passed", "passed", "failed"], { branch: "main", now, ids }));

  await dashboard.goto({ project: project.slug });

  expect((await dashboard.readRows()).map((r) => r.name)).toEqual([withScore.name]);
});

test("TC-DASH-021: Project where no test has a score explains what a score needs", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  const unscored = { suite: suiteName(), name: testName() };
  await project.upload(historyRuns(unscored, ["passed", "failed", "passed"], { branch: "main", now: new Date(), ids: seedIds() }));

  await dashboard.goto({ project: project.slug });

  await expect(dashboard.emptyFlaky).toContainText("No test has a flaky score yet");
  await expect(dashboard.emptyFlaky).toContainText("at least 5 results");
  await expect(dashboard.emptyFlaky).toContainText("a commit that ran more than once");
  await expect(dashboard.rows).toHaveCount(0);
});

test("TC-DASH-022: Project whose only scored test has score 0 lists that test", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  await project.upload(scoredTestsRuns([scored(0)], { commits: 5, branch: "main", now: new Date(), ids: seedIds() }));

  await dashboard.goto({ project: project.slug });

  expect((await dashboard.readRows()).map((r) => r.score)).toEqual(["0%"]);
  await expect(dashboard.emptyFlaky).toHaveCount(0);
});

test("TC-DASH-016: Choosing a branch filter updates the list and the URL", { tag: ["@P2"] }, async ({ seed, dashboard, page }) => {
  const project = await seed.project();
  const now = new Date();
  const ids = seedIds();
  const feature = branchName();
  const flakyOnMain = scored(5);
  const flakyOnFeature = scored(5);
  await project.upload(scoredTestsRuns([flakyOnMain], { commits: COMMITS, branch: "main", now, ids }));
  await project.upload(scoredTestsRuns([flakyOnFeature], { commits: COMMITS, branch: feature, now, ids }));
  await dashboard.goto();

  await dashboard.applyFilter({ project: project.slug });
  await dashboard.applyFilter({ branch: feature });

  const names = (await dashboard.readRows()).map((r) => r.name);
  expect(names).toContain(flakyOnFeature.name);
  expect(names).not.toContain(flakyOnMain.name);
  const url = new URL(page.url());
  expect(url.searchParams.get("project")).toBe(project.slug);
  expect(url.searchParams.get("branch")).toBe(feature);
});

test("TC-DASH-018: Project with no runs explains how to upload the first report", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();

  await dashboard.goto({ project: project.slug });

  await expect(dashboard.emptyRuns).toContainText("No test runs yet");
  await expect(dashboard.emptyRuns).toContainText("/api/runs");
});
