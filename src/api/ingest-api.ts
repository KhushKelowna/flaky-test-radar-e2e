import type { APIRequestContext, APIResponse } from "@playwright/test";
import { z } from "zod";
import { junitXml, type SeedRun } from "../lib/seed.ts";

const uploadResponseSchema = z.object({ runId: z.string() });

/** Uploads seed runs through the app's own ingest API (REQ-INGEST-001, 003). Local app only. */
export class IngestApi {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}

  /** Raw upload response. `authorization: null` sends no Authorization header (REQ-INGEST-001). */
  async uploadResponse(run: SeedRun, authorization: string | null = `Bearer ${this.token}`, contentType = "application/xml"): Promise<APIResponse> {
    const query = new URLSearchParams({
      commit: run.commit,
      branch: run.branch,
      runUrl: run.runUrl,
      startedAt: run.startedAt.toISOString(),
    });
    return this.request.post(`/api/runs?${query.toString()}`, {
      headers: { ...(authorization === null ? {} : { authorization }), "content-type": contentType },
      data: junitXml(run.results),
    });
  }

  /** Posts a report exactly as given with the given query, and returns the raw response. */
  async reportResponse(body: string, contentType: string, query: Readonly<Record<string, string>>): Promise<APIResponse> {
    return this.request.post(`/api/runs?${new URLSearchParams(query).toString()}`, {
      headers: { authorization: `Bearer ${this.token}`, "content-type": contentType },
      data: Buffer.from(body, "utf8"),
    });
  }

  async upload(run: SeedRun): Promise<string> {
    const response = await this.uploadResponse(run);
    if (response.status() !== 201) {
      throw new Error(`Seed upload returned ${response.status()}: ${await response.text()}`);
    }
    return uploadResponseSchema.parse(await response.json()).runId;
  }

  async uploadAll(runs: readonly SeedRun[]): Promise<void> {
    // Sequential, so run order and start times match the scenario.
    for (const run of runs) await this.upload(run);
  }
}
