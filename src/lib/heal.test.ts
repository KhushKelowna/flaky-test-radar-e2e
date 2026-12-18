import { describe, expect, it } from "vitest";
import { brokenLocators, healCandidates, healDiffProblem, renderHealBrief, type SnapshotElement } from "./heal.ts";

const timeoutError = [
  "Error: locator.click: Test timeout of 30000ms exceeded.",
  "Call log:",
  "\u001b[2m  - waiting for getByTestId('filter-apply')\u001b[22m",
  "",
  "> 42 |   await dashboard.applyFilters.click();",
].join("\n");

const chainedError = "Error: expect(locator).toHaveText(expected) failed\n\nLocator: getByTestId('flaky-table').getByTestId('flaky-row-lnk')\nTimeout: 5000ms";

function report(tests: { title: string; status: string; messages: string[] }[]) {
  return {
    suites: [
      {
        title: "web/dashboard.spec.ts",
        file: "web/dashboard.spec.ts",
        specs: [],
        suites: [
          {
            title: "nested",
            file: "web/dashboard.spec.ts",
            specs: tests.map((t) => ({
              title: t.title,
              file: "web/dashboard.spec.ts",
              tests: [{ results: [{ status: t.status, errors: t.messages.map((message) => ({ message })) }] }],
            })),
          },
        ],
      },
    ],
  };
}

const snapshot: SnapshotElement[] = [
  { page: "/dashboard", testId: "dashboard-title", tag: "h1", text: "Flaky Test Radar" },
  { page: "/dashboard", testId: "filter-project", tag: "select", text: "" },
  { page: "/dashboard", testId: "filter-branch", tag: "select", text: "" },
  { page: "/dashboard", testId: "filters-submit", tag: "button", text: "Apply" },
  { page: "/dashboard", testId: "flaky-table", tag: "table", text: "" },
  { page: "/dashboard", testId: "flaky-row-link", tag: "a", text: "checkout pays" },
];

describe("brokenLocators", () => {
  it("REQ-HEAL-002: finds test ids in failed tests' errors that the live pages no longer have", () => {
    const json = report([
      { title: "TC-DASH-017: Opening a shared filter URL applies the filters", status: "timedOut", messages: ["Test timeout", timeoutError] },
      { title: "TC-GEN-001: Dashboard opens", status: "passed", messages: [] },
    ]);
    expect(brokenLocators(json, snapshot)).toEqual([
      { testId: "filter-apply", tests: ["TC-DASH-017: Opening a shared filter URL applies the filters"] },
    ]);
  });

  it("REQ-HEAL-002: reads chained locators and keeps only the ids that are missing", () => {
    const json = report([{ title: "TC-DASH-011: Clicking a test", status: "failed", messages: [chainedError] }]);
    expect(brokenLocators(json, snapshot)).toEqual([{ testId: "flaky-row-lnk", tests: ["TC-DASH-011: Clicking a test"] }]);
  });

  it("REQ-HEAL-002: groups tests that share a broken id and ignores failures with no locator", () => {
    const json = report([
      { title: "B", status: "failed", messages: [timeoutError] },
      { title: "A", status: "timedOut", messages: [timeoutError] },
      { title: "C", status: "failed", messages: ["expect(received).toBe(expected)"] },
    ]);
    expect(brokenLocators(json, snapshot)).toEqual([{ testId: "filter-apply", tests: ["A", "B"] }]);
  });

  it("REQ-HEAL-002: counts a test that passed on retry as healthy", () => {
    const json = report([{ title: "A", status: "failed", messages: [timeoutError] }]);
    const spec = json.suites[0]?.suites[0]?.specs[0];
    spec?.tests[0]?.results.push({ status: "passed", errors: [] });
    expect(brokenLocators(json, snapshot)).toEqual([]);
  });

  it("REQ-HEAL-002: rejects a report that is not Playwright JSON", () => {
    expect(() => brokenLocators({ nope: true }, snapshot)).toThrow();
  });
});

describe("healCandidates", () => {
  it("REQ-HEAL-003: ranks the live ids most like the broken one first", () => {
    const ranked = healCandidates("filter-apply", snapshot).map((c) => c.testId);
    expect(ranked[0]).toBe("filters-submit");
    expect(ranked).toHaveLength(3);
  });

  it("REQ-HEAL-003: lists each live id once", () => {
    const doubled = [...snapshot, { ...snapshot[3], page: "/tests/1" } as SnapshotElement];
    const ids = healCandidates("filter-apply", doubled).map((c) => c.testId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

const diff = (lines: string[]) => ["diff --git a/src/pages/dashboard-page.ts b/src/pages/dashboard-page.ts", "--- a/src/pages/dashboard-page.ts", "+++ b/src/pages/dashboard-page.ts", "@@ -1,1 +1,1 @@", ...lines].join("\n");

describe("healDiffProblem", () => {
  it("REQ-HEAL-004: accepts a change to test ids in page objects", () => {
    const d = diff(['-    this.applyFilters = page.getByTestId("filter-apply");', '+    this.applyFilters = page.getByTestId("filters-submit");']);
    expect(healDiffProblem(["src/pages/dashboard-page.ts"], d)).toBeNull();
  });

  it("REQ-HEAL-004: refuses files outside src/pages", () => {
    expect(healDiffProblem(["src/pages/dashboard-page.ts", "tests/web/dashboard.spec.ts"], "")).toMatch(/tests\/web\/dashboard\.spec\.ts/);
  });

  it("REQ-HEAL-004: refuses any change other than a test id", () => {
    const d = diff(['-    await this.title.waitFor();', '+    await this.title.waitFor({ timeout: 60000 });']);
    expect(healDiffProblem(["src/pages/dashboard-page.ts"], d)).toMatch(/only change data-testid/);
  });

  it("REQ-HEAL-004: refuses an empty change", () => {
    expect(healDiffProblem([], "")).toMatch(/no change/i);
  });
});

describe("renderHealBrief", () => {
  it("REQ-HEAL-003: names each broken id, the failing tests and the candidates", () => {
    const brief = renderHealBrief([{ testId: "filter-apply", tests: ["TC-DASH-017: x"] }], snapshot, "https://example.test/run/1");
    expect(brief).toContain("`filter-apply`");
    expect(brief).toContain("TC-DASH-017: x");
    expect(brief).toContain("`filters-submit` (button \"Apply\" on /dashboard)");
    expect(brief).toContain("only data-testid strings");
  });
});
