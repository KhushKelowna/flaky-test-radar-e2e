/**
 * Self-healing locators (REQ-HEAL-001 to 006). Pure: the nightly workflow's scripts read the
 * Playwright JSON report and a snapshot of the live pages' data-testids, and write the brief.
 */
import { z } from "zod";

export interface SnapshotElement {
  page: string;
  testId: string;
  tag: string;
  text: string;
}

export interface BrokenLocator {
  testId: string;
  tests: string[];
}

const resultSchema = z.object({
  status: z.string(),
  errors: z.array(z.object({ message: z.string().optional() })).default([]),
});
const specSchema = z.object({
  title: z.string(),
  tests: z.array(z.object({ results: z.array(resultSchema) })),
});
interface Suite {
  specs?: z.infer<typeof specSchema>[] | undefined;
  suites?: Suite[] | undefined;
}
const suiteSchema: z.ZodType<Suite> = z.lazy(() =>
  z.object({ specs: z.array(specSchema).optional(), suites: z.array(suiteSchema).optional() }),
);
const reportSchema = z.object({ suites: z.array(suiteSchema) });

function* specsOf(suites: readonly Suite[]): Generator<z.infer<typeof specSchema>> {
  for (const suite of suites) {
    yield* suite.specs ?? [];
    yield* specsOf(suite.suites ?? []);
  }
}

const TEST_ID_IN_ERROR = /getByTestId\((['"`])([^'"`]+)\1\)/g;

/**
 * Test ids that failed tests waited for and that no live page has any more, with the tests that
 * used them. A test that passed on a retry is healthy, so it is left out.
 */
export function brokenLocators(json: unknown, snapshot: readonly SnapshotElement[]): BrokenLocator[] {
  const report = reportSchema.parse(json);
  const live = new Set(snapshot.map((e) => e.testId));
  const byId = new Map<string, Set<string>>();
  for (const spec of specsOf(report.suites)) {
    for (const test of spec.tests) {
      const last = test.results.at(-1);
      if (!last || last.status === "passed" || last.status === "skipped") continue;
      const messages = test.results.flatMap((r) => r.errors.map((e) => e.message ?? ""));
      for (const message of messages) {
        for (const match of message.matchAll(TEST_ID_IN_ERROR)) {
          const id = match[2];
          if (!id || live.has(id)) continue;
          const tests = byId.get(id) ?? new Set<string>();
          tests.add(spec.title);
          byId.set(id, tests);
        }
      }
    }
  }
  return [...byId.entries()]
    .map(([testId, tests]) => ({ testId, tests: [...tests].sort() }))
    .sort((a, b) => a.testId.localeCompare(b.testId));
}

const stem = (word: string): string => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word);
const tokens = (text: string): Set<string> =>
  new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .map(stem),
  );

function similarity(broken: string, element: SnapshotElement): number {
  const a = tokens(broken);
  const shortText = element.text.split(/\s+/).slice(0, 3).join(" ");
  const b = tokens(`${element.testId} ${shortText}`);
  const shared = [...a].filter((t) => b.has(t)).length;
  return shared / new Set([...a, ...b]).size;
}

/** The three live test ids most like a broken one, by shared words in the id and visible text. */
export function healCandidates(broken: string, snapshot: readonly SnapshotElement[], count = 3): SnapshotElement[] {
  const unique = new Map<string, SnapshotElement>();
  for (const element of snapshot) if (!unique.has(element.testId)) unique.set(element.testId, element);
  return [...unique.values()]
    .map((element) => ({ element, score: similarity(broken, element) }))
    .sort((x, y) => y.score - x.score || x.element.testId.localeCompare(y.element.testId))
    .slice(0, count)
    .map((x) => x.element);
}

const PAGE_OBJECT = /^src\/pages\/[^/]+\.ts$/;
const normalise = (line: string): string => line.replace(TEST_ID_IN_ERROR, "getByTestId(?)").trim();

/**
 * Why a heal change is not allowed, or null. A heal may only change data-testid strings in page
 * objects: never a test, an assertion, a wait or anything else (REQ-HEAL-004).
 */
export function healDiffProblem(changedFiles: readonly string[], diff: string): string | null {
  if (changedFiles.length === 0) return "There is no change to open a pull request for.";
  const outside = changedFiles.filter((f) => !PAGE_OBJECT.test(f));
  if (outside.length > 0) return `A heal may only change page objects in src/pages/, not: ${outside.join(", ")}`;
  const removed: string[] = [];
  const added: string[] = [];
  for (const line of diff.split("\n")) {
    if (line.startsWith("---") || line.startsWith("+++")) continue;
    if (line.startsWith("-")) removed.push(normalise(line.slice(1)));
    if (line.startsWith("+")) added.push(normalise(line.slice(1)));
  }
  if (added.length === 0 && removed.length === 0) return "There is no change to open a pull request for.";
  const sortedRemoved = [...removed].sort();
  const sortedAdded = [...added].sort();
  const same = sortedRemoved.length === sortedAdded.length && sortedRemoved.every((line, i) => line === sortedAdded[i]);
  return same ? null : "A heal may only change data-testid strings in getByTestId(...) calls, and nothing else on those lines.";
}

const describeElement = (e: SnapshotElement): string =>
  `\`${e.testId}\` (${e.tag}${e.text ? ` "${e.text.slice(0, 40)}"` : ""} on ${e.page})`;

/** The brief Claude heals from: each broken id, the tests that used it, and likely replacements. */
export function renderHealBrief(broken: readonly BrokenLocator[], snapshot: readonly SnapshotElement[], runUrl: string): string {
  const sections = broken.map((b) => {
    const candidates = healCandidates(b.testId, snapshot).map((e) => `  - ${describeElement(e)}`);
    return [`### \`${b.testId}\``, "", "Failing tests:", ...b.tests.map((t) => `  - ${t}`), "", "Most similar test ids on the live pages:", ...candidates].join("\n");
  });
  return `# Heal broken locators

The nightly run against the live app failed because these data-testids are no longer on its pages
([run](${runUrl})). The full list of live test ids is in reports/live-testids.json.

${sections.join("\n\n")}

## Rules

- Change only data-testid strings in getByTestId(...) calls in src/pages/. The pull request script
  refuses anything else: no tests, assertions, waits or other code.
- Pick the replacement from reports/live-testids.json by what the element is (tag, text, page),
  not only by the closest name. If no live element does the same job, change nothing: the app may
  have lost a feature, which is a defect for a human, not a locator to heal.
- Check with \`npx playwright test --grep @smoke\`, which runs read-only against the live app.
`;
}
