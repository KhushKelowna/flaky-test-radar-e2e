import { branchName, collationProjectNames, mixedCaseProjectNames, seedIds, suiteName, testName } from "../../src/data/test-data.ts";
import { dailyRuns, historyRuns, scoredTestsRuns, utcDay, type SeedStatus } from "../../src/lib/seed.ts";
import { expect, test } from "../fixtures.ts";

// Read API with seeded data (REQ-MOB-005 to 007). Each test seeds its own project.

const oneTest = () => ({ suite: suiteName(), name: testName() });

test("TC-MOB-009: Projects endpoint returns slug and name sorted by name", { tag: ["@P2"] }, async ({ seed, api }) => {
  const names = mixedCaseProjectNames(); // Zeta, alpha, Beta
  const created = [];
  for (const name of names) created.push(await seed.project(name));

  const projects = await api.projects();

  for (const project of created) expect(projects).toContainEqual({ slug: project.slug, name: project.name });
  const ours = projects.filter((p) => names.includes(p.name)).map((p) => p.name);
  const [zeta, alpha, beta] = names;
  expect(ours).toEqual([alpha, beta, zeta]);
});

test("TC-MOB-010: Tests endpoint returns tests flakiest first with all fields", { tag: ["@P1"] }, async ({ seed, api }) => {
  // Adapted: seeds its own project instead of reading demo-shop, which only exists on the live app.
  const project = await seed.project();
  const tests = [1, 6, 3].map((flips) => ({ ...oneTest(), flips }));
  await project.upload(scoredTestsRuns(tests, { commits: 20, branch: "main", now: new Date(), ids: seedIds() }));

  const listed = await api.projectTests(project.slug);

  expect(listed.map((t) => t.score)).toEqual([0.3, 0.15, 0.05]);
  for (const entry of listed) {
    expect(entry).toMatchObject({ countedResults: 40, repeatedCommits: 20, label: expect.any(String) });
    expect(entry.lastFailureAt).not.toBeNull();
  }
});

test("TC-MOB-011: Tests endpoint with a branch returns only that branch", { tag: ["@P2"] }, async ({ seed, api }) => {
  // Adapted: seeds a test that is flaky on main and stable on a feature branch.
  const project = await seed.project();
  const feature = branchName();
  const subject = oneTest();
  const ids = seedIds();
  const now = new Date();
  await project.upload(scoredTestsRuns([{ ...subject, flips: 5 }], { commits: 10, branch: "main", now, ids }));
  await project.upload(scoredTestsRuns([{ ...subject, flips: 0 }], { commits: 3, branch: feature, now, ids }));

  const [onFeature] = await api.projectTests(project.slug, feature);
  const [overall] = await api.projectTests(project.slug);

  expect(onFeature).toMatchObject({ countedResults: 6, repeatedCommits: 3, flippedCommits: 0, score: 0 });
  expect(overall).toMatchObject({ countedResults: 26, repeatedCommits: 13, flippedCommits: 5 });
});

test("TC-MOB-013: Single-test endpoint returns history oldest first", { tag: ["@P1"] }, async ({ seed, api }) => {
  const project = await seed.project();
  const subject = oneTest();
  const statuses: SeedStatus[] = ["passed", "failed", "passed", "passed", "skipped", "passed", "failed", "passed", "passed", "passed"];
  await project.upload(historyRuns(subject, statuses, { branch: "main", now: new Date(), ids: seedIds() }));

  const detail = await api.testDetail(await api.testId(project.slug, subject));

  expect(detail.history).toHaveLength(10);
  expect(detail.history.map((h) => h.status)).toEqual(statuses);
  const times = detail.history.map((h) => Date.parse(h.startedAt));
  times.slice(1).forEach((time, i) => expect(time).toBeGreaterThan(times[i] ?? Infinity));
});

test("TC-MOB-014: Single-test endpoint returns the 50 newest results when there are 51", { tag: ["@P2"] }, async ({ seed, api }) => {
  const project = await seed.project();
  const subject = oneTest();
  const runs = historyRuns(subject, Array<SeedStatus>(51).fill("passed"), { branch: "main", now: new Date(), ids: seedIds() });
  await project.upload(runs);

  const detail = await api.testDetail(await api.testId(project.slug, subject));

  expect(detail.history).toHaveLength(50);
  const commits = detail.history.map((h) => h.commitSha);
  expect(commits).not.toContain(runs[0]?.commit);
  expect(commits).toEqual(runs.slice(1).map((r) => r.commit));
});

test("TC-MOB-019: Project order is the same on databases with different collations", { tag: ["@P2"] }, async ({ seed, api, noDemo }) => {
  // The main app's database uses a language collation, the one without a demo project uses "C" (REQ-SEED-007).
  const names = collationProjectNames();
  for (const name of names) {
    await seed.project(name);
    await noDemo.project(name);
  }

  const ours = (projects: { name: string }[]) => projects.map((p) => p.name).filter((name) => names.includes(name));
  const onLanguageCollation = ours(await api.projects());
  const onC = ours(await noDemo.api.projects());

  expect(onLanguageCollation).toHaveLength(names.length);
  expect(onC).toEqual(onLanguageCollation);
});

test("TC-MOB-021: Tests endpoint returns all tests of a project with 1,000 tests", { tag: ["@P1"] }, async ({ seed, api }) => {
  const project = await seed.project();
  await project.upload(dailyRuns([{ daysAgo: 1, passed: 1_000 }], { suite: suiteName(), branch: "main", now: new Date(), ids: seedIds() }));

  const listed = await api.projectTests(project.slug);

  expect(new Set(listed.map((t) => t.testId)).size).toBe(1_000);
});

test("TC-MOB-022: Tests endpoint leaves out a test that last ran 31 days ago", { tag: ["@P2"] }, async ({ seed, api }) => {
  const project = await seed.project();
  const [recent, old] = [oneTest(), oneTest()];
  const now = new Date();
  const runs = [
    { subject: recent, daysAgo: 29 },
    { subject: old, daysAgo: 31 },
  ].flatMap(({ subject, daysAgo }) =>
    historyRuns(subject, ["passed"], { branch: "main", now, ids: seedIds() }).map((run) => ({ ...run, startedAt: utcDay(now, daysAgo) })),
  );
  await project.upload(runs);

  expect((await api.projectTests(project.slug)).map((t) => t.name)).toEqual([recent.name]);
});
