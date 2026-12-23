import type { APIRequestContext, APIResponse } from "@playwright/test";
import { z } from "zod";

/** Response shapes of the app's public read API (REQ-MOB-005 to 008), validated at the boundary. */
const isoDate = z.iso.datetime({ offset: true });

export const projectsSchema = z.object({
  generatedAt: isoDate,
  projects: z.array(z.object({ slug: z.string(), name: z.string() })),
});

export const projectTestsSchema = z.object({
  generatedAt: isoDate,
  project: z.object({ slug: z.string(), name: z.string() }),
  tests: z.array(
    z.object({
      testId: z.string(),
      suite: z.string(),
      name: z.string(),
      score: z.number().nullable(),
      countedResults: z.number(),
      repeatedCommits: z.number(),
      flippedCommits: z.number(),
      label: z.string().nullable(),
      lastFailureAt: isoDate.nullable(),
    }),
  ),
});

export const testDetailSchema = z.object({
  generatedAt: isoDate,
  test: z.object({
    id: z.string(),
    suite: z.string(),
    name: z.string(),
    project: z.object({ slug: z.string(), name: z.string() }),
    score: z.object({
      score: z.number().nullable(),
      countedResults: z.number(),
      repeatedCommits: z.number(),
      flippedCommits: z.number(),
      label: z.string().nullable(),
    }),
    history: z.array(
      z.object({
        resultId: z.string(),
        status: z.enum(["passed", "failed", "skipped"]),
        commitSha: z.string(),
        branch: z.string(),
        runUrl: z.string(),
        startedAt: isoDate,
      }),
    ),
    latestFailure: z
      .object({ message: z.string().nullable(), runUrl: z.string(), startedAt: isoDate, commitSha: z.string() })
      .nullable(),
  }),
});

export type Project = z.infer<typeof projectsSchema>["projects"][number];
export type ProjectTest = z.infer<typeof projectTestsSchema>["tests"][number];
export type TestDetail = z.infer<typeof testDetailSchema>["test"];

export class ReadApi {
  constructor(private readonly request: APIRequestContext) {}

  projectsResponse(): Promise<APIResponse> {
    return this.request.get("/api/projects");
  }

  projectTestsResponse(slug: string, branch?: string): Promise<APIResponse> {
    const query = branch ? `?${new URLSearchParams({ branch }).toString()}` : "";
    return this.request.get(`/api/projects/${encodeURIComponent(slug)}/tests${query}`);
  }

  testResponse(id: string): Promise<APIResponse> {
    return this.request.get(`/api/tests/${encodeURIComponent(id)}`);
  }

  async projects(): Promise<Project[]> {
    return projectsSchema.parse(await (await this.ok(this.projectsResponse())).json()).projects;
  }

  async projectTests(slug: string, branch?: string): Promise<ProjectTest[]> {
    return projectTestsSchema.parse(await (await this.ok(this.projectTestsResponse(slug, branch))).json()).tests;
  }

  async testDetail(id: string): Promise<TestDetail> {
    return testDetailSchema.parse(await (await this.ok(this.testResponse(id))).json()).test;
  }

  /** The id of a test in a project, found by suite and name. */
  async testId(slug: string, test: { suite: string; name: string }): Promise<string> {
    const found = (await this.projectTests(slug)).find((t) => t.suite === test.suite && t.name === test.name);
    if (!found) throw new Error(`Test ${test.suite} › ${test.name} not found in project ${slug}`);
    return found.testId;
  }

  /** The first project that has at least one scored test, with its tests flakiest first. */
  async projectWithTests(): Promise<{ project: Project; tests: ProjectTest[] }> {
    for (const project of await this.projects()) {
      const tests = await this.projectTests(project.slug);
      if (tests.some((t) => t.score !== null)) return { project, tests };
    }
    throw new Error("No project on the app under test has a scored test. Seed demo data first.");
  }

  private async ok(pending: Promise<APIResponse>): Promise<APIResponse> {
    const response = await pending;
    if (!response.ok()) throw new Error(`${response.url()} returned ${response.status()}`);
    return response;
  }
}
