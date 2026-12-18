import { test as base, type APIResponse } from "@playwright/test";
import { IngestApi } from "../src/api/ingest-api.ts";
import { ReadApi } from "../src/api/read-api.ts";
import { projectToken, shortId } from "../src/data/test-data.ts";
import { registerProject } from "../src/env/register.ts";
import type { SeedRun } from "../src/lib/seed.ts";
import { projectSlug, seedingProblem } from "../src/lib/target.ts";
import { DashboardPage } from "../src/pages/dashboard-page.ts";
import { PageAudit } from "../src/pages/page-audit.ts";
import { TestDetailPage } from "../src/pages/test-detail-page.ts";

export interface SeededProject {
  slug: string;
  name: string;
  upload: (runs: readonly SeedRun[]) => Promise<void>;
  /** Posts one run with no Authorization header and returns the raw response. */
  uploadWithoutAuth: (run: SeedRun) => Promise<APIResponse>;
  /** Posts one run with the given Authorization header value and returns the raw response. */
  uploadWithAuthorization: (run: SeedRun, authorization: string) => Promise<APIResponse>;
  /** Posts one run with a valid token and the given Content-Type, and returns the raw response. */
  uploadWithContentType: (run: SeedRun, contentType: string) => Promise<APIResponse>;
}

export interface Seed {
  /** Creates a fresh, empty project for this test (REQ-SEED-001). */
  project: (name?: string) => Promise<SeededProject>;
}

interface Fixtures {
  api: ReadApi;
  dashboard: DashboardPage;
  testDetail: TestDetailPage;
  audit: PageAudit;
  seed: Seed;
}

/** Tests get page objects, API clients and seeding as fixtures, never raw locators (REQ-GUARD-004). */
export const test = base.extend<Fixtures>({
  api: async ({ request }, use) => {
    await use(new ReadApi(request));
  },
  dashboard: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
  testDetail: async ({ page }, use) => {
    await use(new TestDetailPage(page));
  },
  audit: async ({ page }, use) => {
    await use(new PageAudit(page));
  },
  seed: async ({ request, baseURL }, use, testInfo) => {
    const command = process.env.RADAR_REGISTER_CMD;
    const caseId = /^(TC-[A-Z]+-\d{3})/.exec(testInfo.title)?.[1] ?? "e2e";
    await use({
      project: async (name) => {
        // REQ-SEED-002, 003: fail loudly instead of writing to the live app or skipping.
        const problem = seedingProblem(baseURL, command);
        if (problem || !command) throw new Error(problem ?? "RADAR_REGISTER_CMD is not set");
        const id = shortId();
        const project = { name: name ?? `${caseId} ${id}`, slug: projectSlug(caseId, id), token: projectToken() };
        await registerProject(command, project);
        const ingest = new IngestApi(request, project.token);
        return { slug: project.slug, name: project.name, upload: (runs) => ingest.uploadAll(runs), uploadWithoutAuth: (run) => ingest.uploadResponse(run, null), uploadWithAuthorization: (run, authorization) => ingest.uploadResponse(run, authorization), uploadWithContentType: (run, contentType) => ingest.uploadResponse(run, `Bearer ${project.token}`, contentType) };
      },
    });
  },
});

export { expect } from "@playwright/test";
