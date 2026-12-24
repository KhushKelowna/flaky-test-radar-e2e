import { DEMO_PROJECT_SLUG } from "../../src/data/test-data.ts";
import { refreshDemoData } from "../../src/env/refresh-demo.ts";
import { expect, test } from "../fixtures.ts";

// Refreshing the demo data (REQ-GEN-001). It empties `demo-shop` for a moment, so this file runs as
// the project `demo-refresh`, after every other test (REQ-SEED-008).

test("TC-GEN-008: Shared link to a demo test still opens that test after the demo data is refreshed", { tag: ["@P2"] }, async ({ api, testDetail, baseURL }) => {
  const addresses = async () => new Map((await api.projectTests(DEMO_PROJECT_SLUG)).map((t) => [`${t.suite} › ${t.name}`, t.testId]));
  const before = await addresses();
  expect(before.size).toBeGreaterThan(0);
  const [shared] = await api.projectTests(DEMO_PROJECT_SLUG);
  if (!shared) throw new Error("The demo project has no tests");

  await refreshDemoData(baseURL, process.env.RADAR_SEED_DEMO_CMD);

  expect(await addresses()).toEqual(before);
  await testDetail.goto(shared.testId);
  await expect(testDetail.name).toHaveText(shared.name);
});
