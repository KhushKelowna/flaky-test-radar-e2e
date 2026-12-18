/**
 * Refuses a heal that changes anything but data-testid strings in page objects (REQ-HEAL-004).
 * Reads the working tree's change with git. Exits 1 with the reason.
 */
import { execFileSync } from "node:child_process";
import { healDiffProblem } from "../src/lib/heal.ts";

const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8" });
const changed = git("status", "--porcelain", "--untracked-files=all")
  .split("\n")
  .filter(Boolean)
  .map((line) => line.slice(3));
const problem = healDiffProblem(changed, git("diff", "--unified=0"));
if (problem) {
  console.error(problem);
  process.exit(1);
}
console.log(`Heal change is limited to data-testids in: ${changed.join(", ")}`);
