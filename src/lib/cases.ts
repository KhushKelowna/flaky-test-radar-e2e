/**
 * Test cases from spec-to-test-cases and the Playwright tests that automate them
 * (REQ-CASE-002 to 007). Pure: scripts do the file and process I/O.
 */
import { parse } from "yaml";
import { z } from "zod";

const testCaseSchema = z.object({
  id: z.string().regex(/^TC-[A-Z]+-\d{3}$/),
  title: z.string().min(1),
  traces: z.array(z.object({ requirement: z.string(), quote: z.string() })).min(1),
  level: z.enum(["unit", "api", "ui", "mobile", "e2e"]),
  priority: z.enum(["P1", "P2", "P3"]),
  preconditions: z.array(z.string()).optional(),
  steps: z.array(z.string()).min(1),
  expected: z.array(z.string()).min(1),
  testData: z.record(z.string(), z.unknown()).optional(),
  assumptions: z.array(z.string()).optional(),
  review: z
    .object({ status: z.enum(["draft", "approved", "flagged", "rejected"]) })
    .default({ status: "draft" }),
});

const caseFileSchema = z.object({
  area: z.string(),
  spec: z.string(),
  cases: z.array(testCaseSchema),
});

export type TestCase = z.infer<typeof testCaseSchema>;

/** REQ-CASE-002: parses one YAML file, naming the file and field on failure. */
export function parseCaseFile(text: string, fileName: string): TestCase[] {
  let data: unknown;
  try {
    data = parse(text);
  } catch (error) {
    throw new Error(`${fileName}: not valid YAML: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
  const result = caseFileSchema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `  ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`${fileName}: does not match the test case format:\n${issues}`);
  }
  return result.data.cases;
}

const specSchema = z.object({
  title: z.string(),
  tags: z.array(z.string()),
  file: z.string(),
  line: z.number(),
});

interface ListSuite {
  specs?: z.infer<typeof specSchema>[];
  suites?: ListSuite[];
}

const suiteSchema: z.ZodType<ListSuite> = z.lazy(() =>
  z.object({
    specs: z.array(specSchema).optional(),
    suites: z.array(suiteSchema).optional(),
  }),
);

const listSchema = z.object({ suites: z.array(suiteSchema) });

export type ListedTest = z.infer<typeof specSchema>;

/** Flattens `playwright test --list --reporter=json` output into one entry per test. */
export function listedTests(json: unknown): ListedTest[] {
  const { suites } = listSchema.parse(json);
  const seen = new Map<string, ListedTest>();
  const walk = (suite: ListSuite) => {
    for (const spec of suite.specs ?? []) {
      const key = `${spec.file}:${spec.line}`;
      if (seen.has(key)) continue;
      // The JSON reporter drops the leading @ from tags; put it back so tags read as written.
      const tags = spec.tags.map((tag) => (tag.startsWith("@") ? tag : `@${tag}`));
      seen.set(key, { title: spec.title, tags, file: spec.file, line: spec.line });
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  suites.forEach(walk);
  return [...seen.values()];
}

export interface AreaCoverage {
  area: string;
  automated: number;
  total: number;
}

export interface AutomationReport {
  problems: string[];
  coverage: AreaCoverage[];
}

const areaOf = (id: string) => id.split("-")[1] ?? "";
const PRIORITY_TAGS = ["@P1", "@P2", "@P3"];

/** REQ-CASE-003 to 007: checks each test against its case and counts coverage per area. */
export function checkAutomation(cases: readonly TestCase[], tests: readonly ListedTest[]): AutomationReport {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const automatedAt = new Map<string, string>();
  const problems: string[] = [];

  for (const test of tests) {
    const where = `${test.file}:${test.line}`;
    const id = /^(TC-[A-Z]+-\d{3}): /.exec(test.title)?.[1];
    if (!id) {
      problems.push(`${where} "${test.title}" does not start with a test case ID (REQ-CASE-003)`);
      continue;
    }
    const testCase = byId.get(id);
    if (!testCase) {
      problems.push(`${where} ${id} is not a known test case (REQ-CASE-003)`);
      continue;
    }
    const expectedTitle = `${id}: ${testCase.title}`;
    if (test.title !== expectedTitle) problems.push(`${where} title must be "${expectedTitle}" (REQ-CASE-003)`);

    const priorityTags = test.tags.filter((tag) => PRIORITY_TAGS.includes(tag));
    const wanted = `@${testCase.priority}`;
    if (priorityTags.length !== 1 || priorityTags[0] !== wanted) {
      problems.push(`${where} ${id} needs the tag ${wanted} and no other priority tag (REQ-CASE-004)`);
    }
    if (testCase.review.status === "rejected") problems.push(`${where} ${id} was rejected in review (REQ-CASE-006)`);

    const earlier = automatedAt.get(id);
    if (earlier) problems.push(`${where} ${id} is already automated at ${earlier} (REQ-CASE-005)`);
    else automatedAt.set(id, where);
  }

  const areas = new Map<string, AreaCoverage>();
  for (const testCase of cases) {
    if (testCase.review.status === "rejected") continue;
    const area = areaOf(testCase.id);
    const entry = areas.get(area) ?? { area, automated: 0, total: 0 };
    entry.total += 1;
    if (automatedAt.has(testCase.id)) entry.automated += 1;
    areas.set(area, entry);
  }
  const coverage = [...areas.values()].sort((a, b) => a.area.localeCompare(b.area));
  return { problems, coverage };
}
