/**
 * Builds seed data for the app under test (REQ-SEED-004, 005). Pure: the fixture uploads the runs.
 * Scenarios follow the app's documented score rules, so the expected value is known up front.
 */

export type SeedStatus = "passed" | "failed" | "skipped";

export interface SeedResult {
  suite: string;
  name: string;
  status: SeedStatus;
  message?: string;
}

export interface SeedRun {
  commit: string;
  branch: string;
  runUrl: string;
  startedAt: Date;
  results: SeedResult[];
}

/** Id generators, injected so scenarios stay deterministic in unit tests. */
export interface SeedIds {
  commit: () => string;
  runUrl: () => string;
}

interface RunOptions {
  branch: string;
  now: Date;
  ids: SeedIds;
}

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const escapeXml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");

/** REQ-SEED-004: one JUnit report for one run. */
export function junitXml(results: readonly SeedResult[]): string {
  const cases = results.map((r) => {
    const open = `<testcase classname="${escapeXml(r.suite)}" name="${escapeXml(r.name)}" time="0.1"`;
    if (r.status === "passed") return `    ${open}/>`;
    if (r.status === "skipped") return `    ${open}><skipped/></testcase>`;
    return `    ${open}><failure message="${escapeXml(r.message ?? "Assertion failed")}"/></testcase>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuites>\n  <testsuite name="seed" tests="${results.length}">\n${cases.join("\n")}\n  </testsuite>\n</testsuites>\n`;
}

/**
 * A JUnit report with one test, whose name and failure message are XML as given, not escaped. For
 * checks of how the app reads character references (REQ-INGEST-016).
 */
export function rawJunitXml(test: { suite: string; xmlName: string; xmlMessage?: string }): string {
  const failure = test.xmlMessage === undefined ? "" : `<failure message="${test.xmlMessage}"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="seed" tests="1"><testcase classname="${escapeXml(test.suite)}" name="${test.xmlName}" time="0.1">${failure}</testcase></testsuite>\n`;
}

/**
 * A Playwright JSON report with one test. It ran once in each project, `chromium` only by default.
 * It failed, with `message`, in the projects in `failsIn`: all of them when only a message is given.
 */
export function playwrightJson(test: {
  suite: string;
  name: string;
  message?: string;
  projects?: readonly string[];
  failsIn?: readonly string[];
}): string {
  const { suite, name, message, projects = ["chromium"] } = test;
  const failsIn = test.failsIn ?? (message === undefined ? [] : projects);
  const tests = projects.map((projectName) => ({
    projectName,
    results: [
      failsIn.includes(projectName)
        ? { status: "failed", duration: 100, error: { message: message ?? "Assertion failed" } }
        : { status: "passed", duration: 100 },
    ],
  }));
  return JSON.stringify({ suites: [{ title: suite, file: suite, specs: [{ title: name, tests }] }] });
}

/**
 * A time `daysAgo` calendar days before `now`, at `hhmm` UTC. A time that would be in the future
 * (today, later than now) becomes one minute before now, because the app ignores future runs.
 */
export function utcDay(now: Date, daysAgo: number, hhmm = "12:00"): Date {
  const [hours = 0, minutes = 0] = hhmm.split(":").map(Number);
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - daysAgo * DAY);
  const at = new Date(day.getTime() + (hours * 60 + minutes) * MINUTE);
  return at.getTime() < now.getTime() ? at : new Date(now.getTime() - MINUTE);
}

export interface ScoredTest {
  suite: string;
  name: string;
  /** Commits on which this test both passes and fails. Score = flips / commits. */
  flips: number;
  message?: string;
}

/**
 * Every commit runs twice. Run 1 passes everything; run 2 fails each test on its first `flips`
 * commits. With all runs in the last 7 days, each commit weighs the same (REQ-SCORE-009), so a
 * test's score is exactly flips / commits.
 */
export function scoredTestsRuns(tests: readonly ScoredTest[], options: RunOptions & { commits: number }): SeedRun[] {
  const { commits, branch, now, ids } = options;
  for (const test of tests) {
    if (test.flips > commits) throw new Error(`${test.name}: ${test.flips} flips but only ${commits} commits`);
  }
  const runs: SeedRun[] = [];
  for (let c = 0; c < commits; c += 1) {
    const commit = ids.commit();
    for (const attempt of [0, 1]) {
      const startedAt = new Date(now.getTime() - ((commits - c) * 2 - attempt) * MINUTE);
      const results = tests.map((test): SeedResult => {
        const fails = attempt === 1 && c < test.flips;
        return fails
          ? { suite: test.suite, name: test.name, status: "failed", message: test.message ?? "Assertion failed" }
          : { suite: test.suite, name: test.name, status: "passed" };
      });
      runs.push({ commit, branch, runUrl: ids.runUrl(), startedAt, results });
    }
  }
  return runs;
}

/** One test with the given results, oldest first, one run and commit each, one minute apart. */
export function historyRuns(
  test: { suite: string; name: string },
  statuses: readonly SeedStatus[],
  options: RunOptions & { message?: string; runUrl?: string },
): SeedRun[] {
  const { branch, now, ids, message } = options;
  return statuses.map((status, index) => ({
    commit: ids.commit(),
    branch,
    runUrl: options.runUrl && index === statuses.length - 1 ? options.runUrl : ids.runUrl(),
    startedAt: new Date(now.getTime() - (statuses.length - index + 1) * MINUTE),
    results: [{ ...test, status, ...(status === "failed" ? { message: message ?? "Assertion failed" } : {}) }],
  }));
}

export interface DayCounts {
  daysAgo: number;
  at?: string;
  passed?: number;
  failed?: number;
  skipped?: number;
}

/** One run per entry, at noon UTC unless `at` is given, with that many results of each status. */
export function dailyRuns(days: readonly DayCounts[], options: RunOptions & { suite: string }): SeedRun[] {
  const { suite, branch, now, ids } = options;
  return days.map((day) => {
    const statuses: SeedStatus[] = [
      ...Array<SeedStatus>(day.passed ?? 0).fill("passed"),
      ...Array<SeedStatus>(day.failed ?? 0).fill("failed"),
      ...Array<SeedStatus>(day.skipped ?? 0).fill("skipped"),
    ];
    return {
      commit: ids.commit(),
      branch,
      runUrl: ids.runUrl(),
      startedAt: utcDay(now, day.daysAgo, day.at),
      results: statuses.map((status, i) => ({ suite, name: `result ${i + 1}`, status })),
    };
  });
}
