import { describe, expect, it } from "vitest";
import { checkAutomation, listedTests, parseCaseFile, type TestCase } from "./cases.ts";

const yamlFile = `
area: MOB
spec: 04-mobile.md
cases:
  - id: TC-MOB-012
    title: Tests endpoint for an unknown project returns 404
    traces:
      - requirement: REQ-MOB-006
        quote: An unknown slug returns 404
    technique: negative
    level: api
    priority: P2
    risk: medium
    steps:
      - Send GET /api/projects/no-such-project/tests
    expected:
      - The response status is 404
    confidence:
      score: 100
      rationale: Stated exactly.
`;

const testCase = (id: string, overrides: Partial<TestCase> = {}): TestCase => ({
  id,
  title: `Title of ${id}`,
  level: "ui",
  priority: "P2",
  traces: [{ requirement: "REQ-X-001", quote: "q" }],
  steps: ["s"],
  expected: ["e"],
  review: { status: "draft" },
  ...overrides,
});

const listed = (title: string, tags: string[], line = 1) => ({ title, tags, file: "web/a.spec.ts", line });

describe("parseCaseFile", () => {
  it("REQ-CASE-002: reads a valid test case file", () => {
    const [first] = parseCaseFile(yamlFile, "mobile.yaml");
    expect(first).toMatchObject({ id: "TC-MOB-012", priority: "P2", level: "api", review: { status: "draft" } });
  });

  it("REQ-CASE-002: names the file and the field when a file is invalid", () => {
    expect(() => parseCaseFile(yamlFile.replace("priority: P2", "priority: P9"), "mobile.yaml")).toThrow(
      /mobile\.yaml.*cases\.0\.priority/s,
    );
  });

  it("REQ-CASE-002: rejects a file that is not YAML", () => {
    expect(() => parseCaseFile("cases: [unclosed", "broken.yaml")).toThrow(/broken\.yaml/);
  });
});

describe("listedTests", () => {
  it("REQ-CASE-007: flattens nested suites from playwright --list JSON", () => {
    const json = {
      suites: [
        {
          title: "web/a.spec.ts",
          specs: [{ title: "TC-A-001: one", tags: ["@P1"], file: "web/a.spec.ts", line: 3 }],
          suites: [{ title: "group", specs: [{ title: "TC-A-002: two", tags: ["@P2", "@smoke"], file: "web/a.spec.ts", line: 9 }] }],
        },
      ],
    };
    expect(listedTests(json)).toEqual([
      { title: "TC-A-001: one", tags: ["@P1"], file: "web/a.spec.ts", line: 3 },
      { title: "TC-A-002: two", tags: ["@P2", "@smoke"], file: "web/a.spec.ts", line: 9 },
    ]);
  });

  it("REQ-CASE-004: restores the @ that the JSON reporter drops from tags", () => {
    const spec = { title: "TC-A-001: one", tags: ["P1", "smoke"], file: "a.spec.ts", line: 3 };
    expect(listedTests({ suites: [{ title: "a", specs: [spec] }] })[0]?.tags).toEqual(["@P1", "@smoke"]);
  });

  it("REQ-CASE-007: lists a test once when several Playwright projects run it", () => {
    const spec = { title: "TC-A-001: one", tags: ["@P1"], file: "a.spec.ts", line: 3 };
    expect(listedTests({ suites: [{ title: "a", specs: [spec] }, { title: "a", specs: [spec] }] })).toHaveLength(1);
  });

  it("REQ-CASE-002: rejects output that is not a Playwright list", () => {
    expect(() => listedTests({ nope: true })).toThrow();
  });
});

describe("checkAutomation", () => {
  const cases = [testCase("TC-DASH-001", { priority: "P1" }), testCase("TC-DASH-002"), testCase("TC-MOB-001")];

  it("REQ-CASE-003: accepts a title that is the case ID and its exact title", () => {
    const result = checkAutomation(cases, [listed("TC-DASH-001: Title of TC-DASH-001", ["@P1", "@smoke"])]);
    expect(result.problems).toEqual([]);
  });

  it("REQ-CASE-003: rejects a test with no case ID", () => {
    const { problems } = checkAutomation(cases, [listed("dashboard loads", ["@P1"])]);
    expect(problems).toEqual(['web/a.spec.ts:1 "dashboard loads" does not start with a test case ID (REQ-CASE-003)']);
  });

  it("REQ-CASE-003: rejects an ID that is not in the synced cases", () => {
    const { problems } = checkAutomation(cases, [listed("TC-DASH-999: Made up", ["@P1"])]);
    expect(problems[0]).toMatch(/TC-DASH-999 is not a known test case \(REQ-CASE-003\)/);
  });

  it("REQ-CASE-003: rejects a title that differs from the case title", () => {
    const { problems } = checkAutomation(cases, [listed("TC-DASH-001: Something else", ["@P1"])]);
    expect(problems[0]).toMatch(/title must be "TC-DASH-001: Title of TC-DASH-001" \(REQ-CASE-003\)/);
  });

  it("REQ-CASE-004: rejects a missing or wrong priority tag", () => {
    expect(checkAutomation(cases, [listed("TC-DASH-001: Title of TC-DASH-001", ["@smoke"])]).problems[0]).toMatch(
      /needs the tag @P1 and no other priority tag \(REQ-CASE-004\)/,
    );
    expect(checkAutomation(cases, [listed("TC-DASH-002: Title of TC-DASH-002", ["@P1", "@P2"])]).problems[0]).toMatch(
      /needs the tag @P2 and no other priority tag \(REQ-CASE-004\)/,
    );
  });

  it("REQ-CASE-005: rejects a case automated twice", () => {
    const title = "TC-DASH-002: Title of TC-DASH-002";
    const { problems } = checkAutomation(cases, [listed(title, ["@P2"], 1), listed(title, ["@P2"], 20)]);
    expect(problems).toEqual(["web/a.spec.ts:20 TC-DASH-002 is already automated at web/a.spec.ts:1 (REQ-CASE-005)"]);
  });

  it("REQ-CASE-006: rejects automating a rejected case", () => {
    const rejected = [testCase("TC-DASH-003", { review: { status: "rejected" } })];
    const { problems } = checkAutomation(rejected, [listed("TC-DASH-003: Title of TC-DASH-003", ["@P2"])]);
    expect(problems[0]).toMatch(/TC-DASH-003 was rejected in review \(REQ-CASE-006\)/);
  });

  it("REQ-CASE-007: counts automated cases per area", () => {
    const { coverage } = checkAutomation(cases, [listed("TC-DASH-001: Title of TC-DASH-001", ["@P1"])]);
    expect(coverage).toEqual([
      { area: "DASH", automated: 1, total: 2 },
      { area: "MOB", automated: 0, total: 1 },
    ]);
  });

  it("REQ-CASE-007: leaves rejected cases out of the totals", () => {
    const withRejected = [...cases, testCase("TC-MOB-002", { review: { status: "rejected" } })];
    expect(checkAutomation(withRejected, []).coverage).toContainEqual({ area: "MOB", automated: 0, total: 1 });
  });
});
