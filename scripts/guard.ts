/**
 * Checks every guarded file for hard waits, skipped tests, hard-coded data and stray locators
 * (REQ-GUARD-001 to 005). CI runs this on every pull request.
 */
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { checkSource, formatViolations, isGuardedPath } from "../src/lib/guardrails.ts";

const ROOT = join(import.meta.dirname, "..");

async function main(): Promise<void> {
  const entries = [
    ...(await readdir(join(ROOT, "tests"), { recursive: true })).map((p) => join("tests", p)),
    ...(await readdir(join(ROOT, "src", "pages"), { recursive: true })).map((p) => join("src", "pages", p)),
  ];
  const files = entries.map((p) => relative(ROOT, join(ROOT, p))).filter(isGuardedPath).sort();

  let count = 0;
  for (const file of files) {
    const violations = checkSource(await readFile(join(ROOT, file), "utf8"), file);
    if (violations.length > 0) console.error(formatViolations(file, violations));
    count += violations.length;
  }
  if (count > 0) {
    console.error(`\n${count} guardrail violation(s). See docs/requirements.md (REQ-GUARD).`);
    process.exit(1);
  }
  console.log(`Guardrails pass for ${files.length} files.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
