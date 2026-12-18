/**
 * Reads an `automate` issue and prepares Claude's brief (REQ-AUTO-002, 003).
 * Input (environment): ISSUE_TITLE, ISSUE_BODY, ISSUE_NUMBER. Output: reports/automate-brief.md and,
 * in GitHub Actions, the step outputs case_id and branch. On a problem it writes
 * reports/automate-problem.md for the issue comment and exits 1.
 */
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { automationProblem, branchFor, caseIdFromIssue, renderBrief } from "../src/lib/automate.ts";
import { listPlaywrightTests } from "./list-tests.ts";
import { loadCases } from "./load-cases.ts";

const REPORTS = join(import.meta.dirname, "..", "reports");

const inputSchema = z.object({
  ISSUE_TITLE: z.string(),
  ISSUE_BODY: z.string().default(""),
  ISSUE_NUMBER: z.coerce.number().int().positive(),
});

async function fail(message: string): Promise<never> {
  await writeFile(join(REPORTS, "automate-problem.md"), `${message}\n`);
  console.error(message);
  process.exit(1);
}

async function main(): Promise<void> {
  await mkdir(REPORTS, { recursive: true });
  const input = inputSchema.parse(process.env);
  const id = caseIdFromIssue(input.ISSUE_TITLE, input.ISSUE_BODY);
  if (!id) return fail("This issue must name exactly one test case ID, like `TC-INGEST-001`, in the Test case ID field or the title.");

  const cases = await loadCases();
  const automated = listPlaywrightTests().flatMap((t) => /^(TC-[A-Z]+-\d{3}): /.exec(t.title)?.[1] ?? []);
  const problem = automationProblem(id, cases, automated);
  if (problem) return fail(problem);

  const testCase = cases.find((c) => c.id === id);
  if (!testCase) return fail(`${id} is not a test case.`);
  await writeFile(join(REPORTS, "automate-brief.md"), renderBrief(testCase));
  const branch = branchFor(id, input.ISSUE_NUMBER);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `case_id=${id}\nbranch=${branch}\n`);
  console.log(`Brief for ${id} written to reports/automate-brief.md (branch ${branch}).`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
