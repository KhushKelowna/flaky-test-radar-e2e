import type { APIRequestContext } from "@playwright/test";
import { z } from "zod";
import { junitXml, type SeedRun } from "../lib/seed.ts";

const uploadResponseSchema = z.object({ runId: z.string() });

/** Uploads seed runs through the app's own ingest API (REQ-INGEST-001, 003). Local app only. */
export class IngestApi {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}

  async upload(run: SeedRun): Promise<string> {
    const query = new URLSearchParams({
      commit: run.commit,
      branch: run.branch,
      runUrl: run.runUrl,
      startedAt: run.startedAt.toISOString(),
    });
    const response = await this.request.post(`/api/runs?${query.toString()}`, {
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/xml" },
      data: junitXml(run.results),
    });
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
