/**
 * Checks that every Playwright test automates exactly one known test case (REQ-CASE-003 to 007).
 * Lists the tests with `playwright test --list`, so no browser or network is needed.
 */
import { checkAutomation } from "../src/lib/cases.ts";
import { listPlaywrightTests } from "./list-tests.ts";
import { loadCases } from "./load-cases.ts";

async function main(): Promise<void> {
  const { problems, coverage } = checkAutomation(await loadCases(), listPlaywrightTests());

  for (const { area, automated, total } of coverage) {
    console.log(`${area.padEnd(8)} ${String(automated).padStart(3)} of ${total} cases automated`);
  }
  const automated = coverage.reduce((sum, c) => sum + c.automated, 0);
  const total = coverage.reduce((sum, c) => sum + c.total, 0);
  console.log(`${"Total".padEnd(8)} ${String(automated).padStart(3)} of ${total} cases automated`);

  if (problems.length > 0) {
    console.error(`\n${problems.length} problem(s):\n${problems.join("\n")}`);
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
