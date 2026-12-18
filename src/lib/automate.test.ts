import { describe, expect, it } from "vitest";
import type { TestCase } from "./cases.ts";
import { automationProblem, branchFor, caseIdFromIssue, renderBrief } from "./automate.ts";

const testCase = (overrides: Partial<TestCase> = {}): TestCase => ({
  id: "TC-INGEST-001",
  title: "Upload with a wrong token is rejected with 401",
  traces: [{ requirement: "REQ-INGEST-001", quote: "A missing or wrong token returns HTTP 401" }],
  level: "api",
  priority: "P1",
  steps: ["Send POST /api/runs with a wrong token"],
  expected: ["The response status is 401"],
  review: { status: "approved" },
  ...overrides,
});

describe("caseIdFromIssue", () => {
  it("REQ-AUTO-002: reads the ID from the issue form field", () => {
    const body = "### Test case ID\n\nTC-INGEST-001\n\n### Notes\n\n_No response_";
    expect(caseIdFromIssue("Automate a test case", body)).toBe("TC-INGEST-001");
  });

  it("REQ-AUTO-002: falls back to an ID in the title", () => {
    expect(caseIdFromIssue("Automate TC-DASH-019", "")).toBe("TC-DASH-019");
  });

  it("REQ-AUTO-002: accepts lower case and surrounding spaces in the form field", () => {
    expect(caseIdFromIssue("x", "### Test case ID\n\n  tc-ingest-002  \n")).toBe("TC-INGEST-002");
  });

  it("REQ-AUTO-002: rejects an issue that names no ID or several", () => {
    expect(caseIdFromIssue("Please automate stuff", "no id here")).toBeNull();
    expect(caseIdFromIssue("Automate TC-A-001 and TC-A-002", "")).toBeNull();
  });

  it("REQ-AUTO-002: ignores IDs mentioned in free text when the form field is present", () => {
    const body = "### Test case ID\n\nTC-INGEST-003\n\n### Notes\n\nSimilar to TC-INGEST-004";
    expect(caseIdFromIssue("x", body)).toBe("TC-INGEST-003");
  });
});

describe("automationProblem", () => {
  const cases = [testCase(), testCase({ id: "TC-SCORE-001", level: "unit" }), testCase({ id: "TC-MOB-001", level: "mobile" })];

  it("REQ-AUTO-003: accepts an approved api case that is not automated yet", () => {
    expect(automationProblem("TC-INGEST-001", cases, [])).toBeNull();
  });

  it("REQ-AUTO-003: refuses an unknown case", () => {
    expect(automationProblem("TC-INGEST-999", cases, [])).toMatch(/not a test case/);
  });

  it("REQ-AUTO-003: refuses a case that is already automated", () => {
    expect(automationProblem("TC-INGEST-001", cases, ["TC-INGEST-001"])).toMatch(/already automated/);
  });

  it("REQ-AUTO-003: refuses unit and mobile cases", () => {
    expect(automationProblem("TC-SCORE-001", cases, [])).toMatch(/level unit/);
    expect(automationProblem("TC-MOB-001", cases, [])).toMatch(/level mobile/);
  });

  it("REQ-AUTO-003: refuses a rejected case", () => {
    const rejected = [testCase({ review: { status: "rejected" } })];
    expect(automationProblem("TC-INGEST-001", rejected, [])).toMatch(/rejected/);
  });
});

describe("renderBrief", () => {
  it("REQ-AUTO-004: includes the case as YAML, the title rule and the tag", () => {
    const brief = renderBrief(testCase());
    expect(brief).toContain("id: TC-INGEST-001");
    expect(brief).toContain('"TC-INGEST-001: Upload with a wrong token is rejected with 401"');
    expect(brief).toContain('tag: ["@P1"]');
    expect(brief).toContain("CLAUDE.md");
    expect(brief).toContain("pull request script");
  });
});

describe("branchFor", () => {
  it("REQ-AUTO-005: names the branch after the case and the issue", () => {
    expect(branchFor("TC-INGEST-001", 7)).toBe("automate/tc-ingest-001-issue-7");
  });
});
