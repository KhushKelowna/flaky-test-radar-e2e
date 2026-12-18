import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCaseFile, type TestCase } from "../src/lib/cases.ts";
import { parseCaseSource } from "../src/lib/source.ts";

const CASES_DIR = join(import.meta.dirname, "..", "cases");

/** Loads every synced test case listed in cases/SOURCE.json. */
export async function loadCases(): Promise<TestCase[]> {
  const source = parseCaseSource(JSON.parse(await readFile(join(CASES_DIR, "SOURCE.json"), "utf8")));
  const files = await Promise.all(
    source.files.map(async (file) => parseCaseFile(await readFile(join(CASES_DIR, file), "utf8"), file)),
  );
  return files.flat();
}
