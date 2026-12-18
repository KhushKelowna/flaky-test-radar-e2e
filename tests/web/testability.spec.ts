import { seedIds, suiteName, testName } from "../../src/data/test-data.ts";
import { scoredTestsRuns } from "../../src/lib/seed.ts";
import { expect, test, type Seed } from "../fixtures.ts";

// Read-only demo mode (REQ-GEN-001) and stable data-testid attributes (REQ-GEN-003).

/** A project with two flaky tests, so rows, links and a failure exist. */
async function flakyProject(seed: Seed) {
  const project = await seed.project();
  const tests = [3, 1].map((flips) => ({ suite: suiteName(), name: testName(), flips }));
  await project.upload(scoredTestsRuns(tests, { commits: 10, branch: "main", now: new Date(), ids: seedIds() }));
  return project;
}

const describe = (elements: { tag: string; text: string; href: string | null }[]) =>
  elements.map((e) => `<${e.tag}> "${e.text}"${e.href ? ` href=${e.href}` : ""}`);

test("TC-GEN-002: Demo mode shows no controls that change data", { tag: ["@P2"] }, async ({ seed, dashboard, testDetail, audit }) => {
  const project = await flakyProject(seed);
  const pages = [
    async () => dashboard.goto({ project: project.slug }),
    async () => {
      await dashboard.goto({ project: project.slug });
      await dashboard.rowLinks.first().click();
      await testDetail.name.waitFor();
    },
  ];

  for (const open of pages) {
    await open();
    const elements = await audit.interactiveElements();
    const forms = elements.filter((e) => e.tag === "form");
    expect(forms.every((f) => f.method === "get"), "every form only reads (GET)").toBe(true);
    const changing = elements.filter((e) => /upload|delete|remove|edit|rename|reset|new project/i.test(e.text));
    expect(describe(changing)).toEqual([]);
  }
});

test("TC-GEN-005: Every interactive element on the home page has a data-testid", { tag: ["@P1"] }, async ({ seed, dashboard, audit }) => {
  const project = await flakyProject(seed);

  await dashboard.goto({ project: project.slug });

  const missing = (await audit.interactiveElements()).filter((e) => !e.testId?.trim());
  expect(describe(missing)).toEqual([]);
});

test(
  "TC-GEN-006: Every interactive element on a test detail page has a data-testid",
  { tag: ["@P1"] },
  async ({ seed, api, testDetail, audit }) => {
    const project = await flakyProject(seed);
    const [flakiest] = await api.projectTests(project.slug);
    if (!flakiest) throw new Error("Seeded project has no tests");
    await testDetail.goto(flakiest.testId);
    await expect(testDetail.latestFailureRun).toBeVisible();

    const missing = (await audit.interactiveElements()).filter((e) => !e.testId?.trim());
    expect(describe(missing)).toEqual([]);
  },
);

test(
  "TC-GEN-007: data-testid values are the same after a reload and with different data",
  { tag: ["@P2"] },
  async ({ seed, dashboard, audit }) => {
    const first = await flakyProject(seed);
    const second = await flakyProject(seed);

    await dashboard.goto({ project: first.slug });
    const before = await audit.testIds();
    await dashboard.reload();
    const afterReload = await audit.testIds();
    await dashboard.applyFilter({ project: second.slug });
    const otherProject = await audit.testIds();

    expect(afterReload).toEqual(before);
    expect(otherProject).toEqual(before);
    const unstable = before.filter((id) => /c[a-z0-9]{20,}|\d{10,}|\d{4}-\d{2}-\d{2}/.test(id));
    expect(unstable).toEqual([]);
  },
);
