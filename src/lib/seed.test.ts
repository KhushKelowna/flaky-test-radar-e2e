import { describe, expect, it } from "vitest";
import { dailyRuns, historyRuns, junitXml, playwrightJson, rawJunitXml, scoredTestsRuns, utcDay, type SeedIds } from "./seed.ts";

const NOW = new Date("2026-12-18T09:00:00Z");

/** Deterministic ids so expected runs can be written out. */
const ids = (): SeedIds => {
  let n = 0;
  return { commit: () => `c${++n}`, runUrl: () => `https://ci.test/runs/${++n}` };
};

describe("junitXml", () => {
  it("REQ-SEED-004: writes passed, failed and skipped testcases", () => {
    const xml = junitXml([
      { suite: "cart", name: "adds item", status: "passed" },
      { suite: "cart", name: "totals", status: "failed", message: "expected 2 got 3" },
      { suite: "cart", name: "coupon", status: "skipped" },
    ]);
    expect(xml).toContain('<testcase classname="cart" name="adds item" time="0.1"/>');
    expect(xml).toContain('<testcase classname="cart" name="totals" time="0.1"><failure message="expected 2 got 3"/></testcase>');
    expect(xml).toContain('<testcase classname="cart" name="coupon" time="0.1"><skipped/></testcase>');
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<testsuites>/);
  });

  it("REQ-SEED-004: escapes XML special characters in names and messages", () => {
    const xml = junitXml([{ suite: "a<b", name: `"q" & 'r'`, status: "failed", message: "x > y" }]);
    expect(xml).toContain('classname="a&lt;b" name="&quot;q&quot; &amp; &apos;r&apos;"');
    expect(xml).toContain('message="x &gt; y"');
  });

  it("REQ-SEED-004: gives a failure without a message a default one", () => {
    expect(junitXml([{ suite: "s", name: "n", status: "failed" }])).toContain('<failure message="Assertion failed"/>');
  });
});

describe("utcDay", () => {
  it("REQ-SEED-005: returns a time on a day counted back from now, in UTC", () => {
    expect(utcDay(NOW, 2, "23:30").toISOString()).toBe("2026-12-16T23:30:00.000Z");
    expect(utcDay(NOW, 1, "00:30").toISOString()).toBe("2026-12-17T00:30:00.000Z");
  });

  it("REQ-SEED-005: never returns a time after now", () => {
    expect(utcDay(NOW, 0, "12:00").getTime()).toBeLessThan(NOW.getTime());
  });
});

describe("scoredTestsRuns", () => {
  const tests = [
    { suite: "s", name: "one flip", flips: 1 },
    { suite: "s", name: "three flips", flips: 3 },
  ];

  it("REQ-SEED-005: runs every commit twice and fails a test on its first `flips` commits", () => {
    const runs = scoredTestsRuns(tests, { commits: 4, branch: "main", now: NOW, ids: ids() });
    expect(runs).toHaveLength(8);
    const failedPerTest = (name: string) =>
      runs.flatMap((r) => r.results).filter((r) => r.name === name && r.status === "failed").length;
    expect(failedPerTest("one flip")).toBe(1);
    expect(failedPerTest("three flips")).toBe(3);
  });

  it("REQ-SEED-005: puts both runs of a commit on the same SHA and gives each run its own URL", () => {
    const runs = scoredTestsRuns(tests, { commits: 3, branch: "main", now: NOW, ids: ids() }).slice(0, 4);
    expect(runs.map((r) => r.commit)).toEqual(["c1", "c1", "c4", "c4"]);
    expect(new Set(runs.map((r) => r.runUrl)).size).toBe(4);
  });

  it("REQ-SEED-005: keeps every run inside the last 7 days so all commits weigh the same (REQ-SCORE-009)", () => {
    const runs = scoredTestsRuns(tests, { commits: 20, branch: "main", now: NOW, ids: ids() });
    for (const run of runs) {
      expect(run.startedAt.getTime()).toBeLessThan(NOW.getTime());
      expect(NOW.getTime() - run.startedAt.getTime()).toBeLessThan(7 * 24 * 60 * 60 * 1000);
    }
  });

  it("REQ-SEED-005: carries a failure message on failed results", () => {
    const runs = scoredTestsRuns([{ suite: "s", name: "n", flips: 1, message: "boom" }], { commits: 1, branch: "main", now: NOW, ids: ids() });
    expect(runs[1]?.results[0]).toEqual({ suite: "s", name: "n", status: "failed", message: "boom" });
  });

  it("REQ-SEED-005: rejects more flips than commits", () => {
    expect(() => scoredTestsRuns([{ suite: "s", name: "n", flips: 3 }], { commits: 2, branch: "main", now: NOW, ids: ids() })).toThrow(
      /3 flips but only 2 commits/,
    );
  });
});

describe("historyRuns", () => {
  it("REQ-SEED-005: makes one run per status, oldest first, one minute apart, ending before now", () => {
    const runs = historyRuns({ suite: "s", name: "n" }, ["skipped", "passed", "failed"], { branch: "main", now: NOW, ids: ids() });
    expect(runs.map((r) => r.results[0]?.status)).toEqual(["skipped", "passed", "failed"]);
    expect(runs.map((r) => r.startedAt.toISOString())).toEqual([
      "2026-12-18T08:56:00.000Z",
      "2026-12-18T08:57:00.000Z",
      "2026-12-18T08:58:00.000Z",
    ]);
    expect(new Set(runs.map((r) => r.commit)).size).toBe(3);
  });

  it("REQ-SEED-005: attaches the failure message and a chosen run URL to failed results", () => {
    const runs = historyRuns({ suite: "s", name: "n" }, ["failed"], {
      branch: "main",
      now: NOW,
      ids: ids(),
      message: "expected 2 got 3",
      runUrl: "https://ci.test/runs/9",
    });
    expect(runs[0]).toMatchObject({ runUrl: "https://ci.test/runs/9", results: [{ status: "failed", message: "expected 2 got 3" }] });
  });
});

describe("dailyRuns", () => {
  it("REQ-SEED-005: makes one run per day with the requested counts", () => {
    const runs = dailyRuns([{ daysAgo: 3, passed: 2, failed: 1, skipped: 1 }], { suite: "daily", branch: "main", now: NOW, ids: ids() });
    expect(runs).toHaveLength(1);
    expect(runs[0]?.startedAt.toISOString()).toBe("2026-12-15T12:00:00.000Z");
    expect(runs[0]?.results.map((r) => r.status)).toEqual(["passed", "passed", "failed", "skipped"]);
  });

  it("REQ-SEED-005: accepts an exact time of day", () => {
    const runs = dailyRuns([{ daysAgo: 2, at: "23:30", passed: 1 }], { suite: "d", branch: "main", now: NOW, ids: ids() });
    expect(runs[0]?.startedAt.toISOString()).toBe("2026-12-16T23:30:00.000Z");
  });

  it("REQ-SEED-005: names each result uniquely within the run", () => {
    const runs = dailyRuns([{ daysAgo: 0, passed: 3 }], { suite: "d", branch: "main", now: NOW, ids: ids() });
    expect(new Set(runs[0]?.results.map((r) => r.name)).size).toBe(3);
  });
});

describe("rawJunitXml", () => {
  it("REQ-SEED-004: keeps character references as given, and escapes the suite", () => {
    const xml = rawJunitXml({ suite: "a&b", xmlName: "it&#39;s", xmlMessage: "one&#10;two" });
    expect(xml).toContain('classname="a&amp;b" name="it&#39;s"');
    expect(xml).toContain('<failure message="one&#10;two"/>');
  });

  it("REQ-SEED-004: writes a passed test when there is no message", () => {
    expect(rawJunitXml({ suite: "a", xmlName: "b" })).not.toContain("<failure");
  });
});

describe("playwrightJson", () => {
  it("REQ-SEED-004: writes a failed test with its message, NUL characters included", () => {
    const report: unknown = JSON.parse(playwrightJson({ suite: "a.spec.ts", name: "b", message: "x\0y" }));
    expect(report).toMatchObject({
      suites: [{ file: "a.spec.ts", specs: [{ title: "b", tests: [{ results: [{ status: "failed", error: { message: "x\0y" } }] }] }] }],
    });
  });

  it("REQ-SEED-004: writes one result per project, failed only where asked", () => {
    const report: unknown = JSON.parse(playwrightJson({ suite: "a.spec.ts", name: "b", projects: ["chromium", "firefox"], failsIn: ["firefox"] }));
    expect(report).toMatchObject({
      suites: [{ specs: [{ tests: [{ projectName: "chromium", results: [{ status: "passed" }] }, { projectName: "firefox", results: [{ status: "failed" }] }] }] }],
    });
  });

  it("REQ-SEED-004: writes a passed test when there is no message", () => {
    expect(playwrightJson({ suite: "a.spec.ts", name: "b" })).toContain('"status":"passed"');
  });
});
