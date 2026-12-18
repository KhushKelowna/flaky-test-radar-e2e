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
      label: z.string(),
      lastFailureAt: isoDate.nullable(),
    }),
  ),
});

export type Project = z.infer<typeof projectsSchema>["projects"][number];
export type ProjectTest = z.infer<typeof projectTestsSchema>["tests"][number];

export class ReadApi {
  constructor(private readonly request: APIRequestContext) {}

  projectsResponse(): Promise<APIResponse> {
    return this.request.get("/api/projects");
  }

  projectTestsResponse(slug: string): Promise<APIResponse> {
    return this.request.get(`/api/projects/${encodeURIComponent(slug)}/tests`);
  }

  testResponse(id: string): Promise<APIResponse> {
    return this.request.get(`/api/tests/${encodeURIComponent(id)}`);
  }

  async projects(): Promise<Project[]> {
    return projectsSchema.parse(await (await this.ok(this.projectsResponse())).json()).projects;
  }

  async projectTests(slug: string): Promise<ProjectTest[]> {
    return projectTestsSchema.parse(await (await this.ok(this.projectTestsResponse(slug))).json()).tests;
  }

  /** The first project that has at least one scored test, with its tests flakiest first. */
  async projectWithTests(): Promise<{ project: Project; tests: ProjectTest[] }> {
    for (const project of await this.projects()) {
      const tests = await this.projectTests(project.slug);
      if (tests.length > 0) return { project, tests };
    }
    throw new Error("No project on the app under test has any tests. Seed demo data first.");
  }

  private async ok(pending: Promise<APIResponse>): Promise<APIResponse> {
    const response = await pending;
    if (!response.ok()) throw new Error(`${response.url()} returned ${response.status()}`);
    return response;
  }
}
