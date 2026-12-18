import { execFileSync } from "node:child_process";
import { listedTests, type ListedTest } from "../src/lib/cases.ts";

/** Lists every Playwright test without running it (no browser or network needed). */
export function listPlaywrightTests(): ListedTest[] {
  const output = execFileSync("npx", ["playwright", "test", "--list", "--reporter=json"], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  return listedTests(JSON.parse(output));
}
