import { request, type FullConfig } from "@playwright/test";
import { IngestApi } from "../src/api/ingest-api.ts";
import { projectToken, seedIds, suiteName, testName } from "../src/data/test-data.ts";
import { registerProject } from "../src/env/register.ts";
import { dailyRuns, scoredTestsRuns } from "../src/lib/seed.ts";
import { seedingProblem } from "../src/lib/target.ts";

/**
 * REQ-SEED-006: against a local app, seed a baseline demo project so the smoke tests find data, as
 * they do on the live app. Against the live app this does nothing. The name sorts first, so it is
 * the first project with scored tests. `demo-shop` itself comes from the app's db:seed-demo.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL;
  const command = process.env.RADAR_REGISTER_CMD;
  if (!command || seedingProblem(baseURL, command)) return;

  const token = projectToken();
  await registerProject(command, { name: "A demo shop (e2e)", slug: "e2e-demo", token });
  const context = await request.newContext({ baseURL });
  const ingest = new IngestApi(context, token);
  const now = new Date();
  const ids = seedIds();
  const flips = [6, 3, 1, 0];
  await ingest.uploadAll(
    scoredTestsRuns(
      flips.map((count) => ({ suite: suiteName(), name: testName(), flips: count })),
      { commits: 10, branch: "main", now, ids },
    ),
  );
  await ingest.uploadAll(
    dailyRuns(
      Array.from({ length: 5 }, (_, i) => ({ daysAgo: i + 1, passed: 8, failed: i % 2 })),
      { suite: suiteName(), branch: "release", now, ids },
    ),
  );
  await context.dispose();
}
