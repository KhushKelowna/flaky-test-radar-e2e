import { seedIds, suiteName, testName } from "../../src/data/test-data.ts";
import { historyRuns } from "../../src/lib/seed.ts";
import { expect, test } from "../fixtures.ts";

// Ingest API (REQ-INGEST-001). Each test seeds its own project.

test("TC-INGEST-002: Upload with no Authorization header returns 401", { tag: ["@P1"] }, async ({ seed, api }) => {
  // Seeds an empty project so "no run is stored" can be checked through the read API.
  const project = await seed.project();
  const subject = { suite: suiteName(), name: testName() };
  const [run] = historyRuns(subject, ["passed"], { branch: "main", now: new Date(), ids: seedIds() });
  if (!run) throw new Error("No seed run built");

  const response = await project.uploadWithoutAuth(run);

  expect(response.status()).toBe(401);
  expect(await api.projectTests(project.slug)).toEqual([]);
});
