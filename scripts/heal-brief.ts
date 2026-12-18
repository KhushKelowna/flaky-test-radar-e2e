/**
 * Finds locators the nightly run broke and writes Claude's heal brief (REQ-HEAL-002, 003).
 * Input: reports/results.json, reports/live-testids.json, RUN_URL. Output: reports/heal-brief.md
 * and, in GitHub Actions, the step output `broken` (true or false).
 */
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { brokenLocators, renderHealBrief } from "../src/lib/heal.ts";

const REPORTS = join(import.meta.dirname, "..", "reports");
const snapshotSchema = z.array(z.object({ page: z.string(), testId: z.string(), tag: z.string(), text: z.string() }));

async function main(): Promise<void> {
  const results: unknown = JSON.parse(await readFile(join(REPORTS, "results.json"), "utf8"));
  const snapshot = snapshotSchema.parse(JSON.parse(await readFile(join(REPORTS, "live-testids.json"), "utf8")));
  const broken = brokenLocators(results, snapshot);
  if (broken.length > 0) {
    await writeFile(join(REPORTS, "heal-brief.md"), renderHealBrief(broken, snapshot, process.env.RUN_URL ?? ""));
    console.log(`Broken test ids: ${broken.map((b) => b.testId).join(", ")}. Brief in reports/heal-brief.md.`);
  } else {
    console.log("No failure was caused by a missing data-testid, so there is nothing to heal.");
  }
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `broken=${broken.length > 0}\n`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
