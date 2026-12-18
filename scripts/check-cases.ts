/**
 * Checks that every Playwright test automates exactly one known test case (REQ-CASE-003 to 007).
 * Lists the tests with `playwright test --list`, so no browser or network is needed.
 */
import { execFileSync } from "node:child_process";
import { checkAutomation, listedTests } from "../src/lib/cases.ts";
import { loadCases } from "./load-cases.ts";

async function main(): Promise<void> {
  const output = execFileSync("npx", ["playwright", "test", "--list", "--reporter=json"], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  const tests = listedTests(JSON.parse(output));
  const { problems, coverage } = checkAutomation(await loadCases(), tests);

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
