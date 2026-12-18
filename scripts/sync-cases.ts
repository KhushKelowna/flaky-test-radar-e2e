/**
 * Copies the test cases from spec-to-test-cases at a pinned commit (REQ-CASE-001, 002).
 *
 *   npm run cases:sync               re-fetch at the commit in cases/SOURCE.json
 *   npm run cases:sync -- <sha>      move the pin to another full commit SHA
 */
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCaseFile } from "../src/lib/cases.ts";
import { parseCaseSource, rawFileUrl } from "../src/lib/source.ts";

const CASES_DIR = join(import.meta.dirname, "..", "cases");
const SOURCE_FILE = join(CASES_DIR, "SOURCE.json");

async function main(): Promise<void> {
  const current = parseCaseSource(JSON.parse(await readFile(SOURCE_FILE, "utf8")));
  const source = parseCaseSource({ ...current, commit: process.argv[2] ?? current.commit });

  const contents = new Map<string, string>();
  let total = 0;
  for (const file of source.files) {
    const url = rawFileUrl(source, file);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`GET ${url} returned ${response.status}`);
    const text = await response.text();
    total += parseCaseFile(text, file).length;
    contents.set(file, text);
  }

  for (const name of await readdir(CASES_DIR)) {
    if (name.endsWith(".yaml")) await rm(join(CASES_DIR, name));
  }
  for (const [file, text] of contents) await writeFile(join(CASES_DIR, file), text);
  await writeFile(SOURCE_FILE, `${JSON.stringify(source, null, 2)}\n`);
  console.log(`Synced ${source.files.length} files with ${total} test cases from ${source.repo}@${source.commit.slice(0, 7)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
