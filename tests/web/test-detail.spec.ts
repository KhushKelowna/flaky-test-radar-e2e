import { ciRunUrl, failureMessage, seedIds, suiteName, testName } from "../../src/data/test-data.ts";
import { historyRuns, type SeedStatus } from "../../src/lib/seed.ts";
import { expect, test } from "../fixtures.ts";

// Test detail page (REQ-DASH-003, 004, 007, REQ-SCORE-002).

const oneTest = () => ({ suite: suiteName(), name: testName() });

test(
  "TC-DASH-012: Result strip shows the last 50 results with the newest on the right",
  { tag: ["@P2"] },
  async ({ seed, api, testDetail }) => {
    const project = await seed.project();
    const subject = oneTest();
    const statuses: SeedStatus[] = ["skipped", ...Array<SeedStatus>(49).fill("passed"), "failed"];
    await project.upload(historyRuns(subject, statuses, { branch: "main", now: new Date(), ids: seedIds() }));

    await testDetail.goto(await api.testId(project.slug, subject));

    await expect(testDetail.results).toHaveCount(50);
    const cells = await testDetail.readStrip();
    expect(cells.at(-1)?.testId).toBe("result-failed");
    expect(cells.map((c) => c.testId)).not.toContain("result-skipped");
  },
);

test("TC-DASH-013: Result strip cells are coloured and labelled by outcome", { tag: ["@P2"] }, async ({ seed, api, testDetail }) => {
  const project = await seed.project();
  const subject = oneTest();
  await project.upload(historyRuns(subject, ["passed", "failed", "skipped"], { branch: "main", now: new Date(), ids: seedIds() }));

  await testDetail.goto(await api.testId(project.slug, subject));

  const cells = await testDetail.readStrip();
  expect(cells.map((c) => c.testId)).toEqual(["result-passed", "result-failed", "result-skipped"]);
  expect(new Set(cells.map((c) => c.colour)).size).toBe(3);
  expect(cells[0]?.text).toContain("Passed");
  expect(cells[1]?.text).toContain("Failed");
  expect(cells[2]?.text).toContain("Skipped");
});

test(
  "TC-DASH-014: Detail page shows the latest failure message and a CI run link",
  { tag: ["@P2"] },
  async ({ seed, api, testDetail }) => {
    const project = await seed.project();
    const subject = oneTest();
    const message = failureMessage();
    const runUrl = ciRunUrl();
    await project.upload(historyRuns(subject, ["passed", "failed"], { branch: "main", now: new Date(), ids: seedIds(), message, runUrl }));

    await testDetail.goto(await api.testId(project.slug, subject));

    await expect(testDetail.latestFailure).toContainText(message);
    await expect(testDetail.latestFailureRun).toHaveAttribute("href", runUrl);
  },
);

test(
  "TC-DASH-015: Detail page of a test that never failed shows no failure message",
  { tag: ["@P3"] },
  async ({ seed, api, testDetail }) => {
    const project = await seed.project();
    const subject = oneTest();
    await project.upload(historyRuns(subject, ["passed", "passed", "passed"], { branch: "main", now: new Date(), ids: seedIds() }));

    await testDetail.goto(await api.testId(project.slug, subject));

    await expect(testDetail.latestFailure).toContainText("never failed");
    await expect(testDetail.latestFailureRun).toHaveCount(0);
  },
);

test("TC-SCORE-005: Shows Not enough data below the minimum", { tag: ["@P2"] }, async ({ seed, api, testDetail }) => {
  const project = await seed.project();
  const subject = oneTest();
  await project.upload(historyRuns(subject, ["passed", "failed", "passed"], { branch: "main", now: new Date(), ids: seedIds() }));

  await testDetail.goto(await api.testId(project.slug, subject));

  await expect(testDetail.score).toHaveText("Not enough data");
  await expect(testDetail.score).not.toContainText("%");
});
