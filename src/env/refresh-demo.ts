import { exec } from "node:child_process";
import { promisify } from "node:util";
import { seedingProblem } from "../lib/target.ts";

/** Replaces the local app's demo data with the app's own `db:seed-demo` script (REQ-SEED-008). */
export async function refreshDemoData(baseURL: string | undefined, command: string | undefined): Promise<void> {
  if (!command?.trim()) {
    throw new Error('RADAR_SEED_DEMO_CMD is not set, so the demo data cannot be refreshed. See the README ("Run the regression suite").');
  }
  const problem = seedingProblem(baseURL, command);
  if (problem) throw new Error(problem);
  await promisify(exec)(command);
}
