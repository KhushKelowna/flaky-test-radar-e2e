import {
  DEMO_PROJECT_SLUG,
  earlyProjectName,
  firstProjectNames,
  mixedCaseProjectNames,
  unknownProjectSlug,
} from "../../src/data/test-data.ts";
import { expect, test } from "../fixtures.ts";

// Which project the dashboard opens on (REQ-DASH-012) and the order of the project filter (REQ-MOB-009).
// The main app has the demo project (REQ-SEED-006). `noDemo` is a second copy without one (REQ-SEED-007).

// TC-DASH-025 and 026 each need the first project by name on that copy, so they run one after the other.
test.describe.configure({ mode: "default" });

test("TC-DASH-023: Dashboard with no project in the URL opens on the demo project", { tag: ["@P2"] }, async ({ seed, api, dashboard }) => {
  await seed.project(earlyProjectName());

  await dashboard.goto();

  await expect(dashboard.projectFilter).toHaveValue(DEMO_PROJECT_SLUG);
  const demoTests = (await api.projectTests(DEMO_PROJECT_SLUG)).map((t) => t.name);
  for (const row of await dashboard.readRows()) expect(demoTests).toContain(row.name);
});

test("TC-DASH-024: Dashboard with an unknown project in the URL opens on the demo project", { tag: ["@P2"] }, async ({ seed, api, dashboard }) => {
  await seed.project(earlyProjectName());

  await dashboard.goto({ project: unknownProjectSlug() });

  await expect(dashboard.projectFilter).toHaveValue(DEMO_PROJECT_SLUG);
  const demoTests = (await api.projectTests(DEMO_PROJECT_SLUG)).map((t) => t.name);
  for (const row of await dashboard.readRows()) expect(demoTests).toContain(row.name);
});

test("TC-DASH-025: Dashboard with no project in the URL and no demo project opens on the first by name", { tag: ["@P2"] }, async ({ noDemo }) => {
  const names = firstProjectNames();
  await noDemo.project(names.beta);
  const alpha = await noDemo.project(names.alpha);

  await noDemo.dashboard.goto();

  await expect(noDemo.dashboard.projectFilter).toHaveValue(alpha);
});

test("TC-DASH-026: Dashboard with an unknown project and no demo project opens on the first by name", { tag: ["@P3"] }, async ({ noDemo }) => {
  const names = firstProjectNames();
  await noDemo.project(names.beta);
  const alpha = await noDemo.project(names.alpha);

  await noDemo.dashboard.goto({ project: unknownProjectSlug() });

  await expect(noDemo.dashboard.projectFilter).toHaveValue(alpha);
});

test("TC-MOB-020: Dashboard project filter lists projects in the same order as the projects endpoint", { tag: ["@P2"] }, async ({ seed, api, dashboard }) => {
  // Other tests add projects at the same time, so only this test's projects are compared.
  const names = mixedCaseProjectNames(); // Zeta, alpha, Beta
  for (const name of names) await seed.project(name);
  const ours = (all: string[]) => all.filter((name) => names.includes(name));

  const fromEndpoint = ours((await api.projects()).map((p) => p.name));
  await dashboard.goto();

  const [zeta, alpha, beta] = names;
  expect(ours(await dashboard.projectOptions())).toEqual(fromEndpoint);
  expect(fromEndpoint).toEqual([alpha, beta, zeta]);
});
