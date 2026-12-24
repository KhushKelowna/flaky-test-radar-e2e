import { test as base, type APIResponse } from "@playwright/test";
import { IngestApi } from "../src/api/ingest-api.ts";
import { ReadApi } from "../src/api/read-api.ts";
import { ciRunUrl, commitSha, projectToken, shortId } from "../src/data/test-data.ts";
import { registerProject } from "../src/env/register.ts";
import type { SeedRun } from "../src/lib/seed.ts";
import { noDemoProblem, projectSlug, seedingProblem } from "../src/lib/target.ts";
import { DashboardPage } from "../src/pages/dashboard-page.ts";
import { LandingPage } from "../src/pages/landing-page.ts";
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
  /** Posts a report body as given, with a valid token, and returns the raw response. */
  uploadReport: (body: string, contentType: "application/xml" | "application/json", query?: Partial<UploadQuery>) => Promise<APIResponse>;
}

export interface UploadQuery {
  commit: string;
  branch: string;
  runUrl: string;
  startedAt: string;
}

/** A second local copy of the app, with no demo project and another database collation (REQ-SEED-007). */
export interface NoDemoApp {
  dashboard: DashboardPage;
  api: ReadApi;
  /** Registers an empty project there and returns its slug. */
  project: (name: string) => Promise<string>;
}

export interface Seed {
  /** Creates a fresh, empty project for this test (REQ-SEED-001). */
  project: (name?: string) => Promise<SeededProject>;
}

interface Fixtures {
  api: ReadApi;
  dashboard: DashboardPage;
  landing: LandingPage;
  testDetail: TestDetailPage;
  audit: PageAudit;
  seed: Seed;
  noDemo: NoDemoApp;
}

/** Tests get page objects, API clients and seeding as fixtures, never raw locators (REQ-GUARD-004). */
export const test = base.extend<Fixtures>({
  api: async ({ request }, use) => {
    await use(new ReadApi(request));
  },
  dashboard: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
  landing: async ({ page }, use) => {
    await use(new LandingPage(page));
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
        return { slug: project.slug, name: project.name, upload: (runs) => ingest.uploadAll(runs), uploadWithoutAuth: (run) => ingest.uploadResponse(run, null), uploadWithAuthorization: (run, authorization) => ingest.uploadResponse(run, authorization), uploadWithContentType: (run, contentType) => ingest.uploadResponse(run, `Bearer ${project.token}`, contentType), uploadReport: (body, contentType, query) => ingest.reportResponse(body, contentType, { commit: commitSha(), branch: "main", runUrl: ciRunUrl(), startedAt: new Date().toISOString(), ...query }) };
      },
    });
  },
  noDemo: async ({ browser, playwright }, use, testInfo) => {
    const command = process.env.RADAR_REGISTER_CMD;
    const baseURL = process.env.NO_DEMO_BASE_URL;
    const databaseUrl = process.env.NO_DEMO_DATABASE_URL;
    const caseId = /^(TC-[A-Z]+-\d{3})/.exec(testInfo.title)?.[1] ?? "e2e";
    const problem = noDemoProblem(baseURL, databaseUrl, command);
    if (problem || !command || !baseURL) throw new Error(problem ?? "NO_DEMO_BASE_URL is not set");
    const context = await browser.newContext({ baseURL });
    const request = await playwright.request.newContext({ baseURL });
    await use({
      dashboard: new DashboardPage(await context.newPage()),
      api: new ReadApi(request),
      project: async (name) => {
        const slug = projectSlug(caseId, shortId());
        await registerProject(command, { name, slug, token: projectToken() }, databaseUrl);
        return slug;
      },
    });
    await request.dispose();
    await context.close();
  },
});

export { expect } from "@playwright/test";
