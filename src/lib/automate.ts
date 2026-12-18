/**
 * Turns an `automate` issue into a brief for Claude (REQ-AUTO-002 to 004). Pure: the workflow
 * script reads the issue and the synced cases, and writes the outputs.
 */
import { stringify } from "yaml";
import type { TestCase } from "./cases.ts";

const ID = /\bTC-[A-Z]+-\d{3}\b/gi;
const FORM_FIELD = /^### Test case ID\s*\n+\s*(\S+)\s*$/im;

/** The one test case ID an issue names: from the form field if present, else from the title. */
export function caseIdFromIssue(title: string, body: string): string | null {
  const field = FORM_FIELD.exec(body)?.[1];
  if (field) return /^TC-[A-Z]+-\d{3}$/i.test(field) ? field.toUpperCase() : null;
  const inTitle = [...new Set((title.match(ID) ?? []).map((id) => id.toUpperCase()))];
  return inTitle.length === 1 ? (inTitle[0] ?? null) : null;
}

const AUTOMATABLE_LEVELS = new Set(["api", "ui", "e2e"]);

/** Why this case cannot be automated by the workflow, or null when it can. */
export function automationProblem(id: string, cases: readonly TestCase[], automatedIds: readonly string[]): string | null {
  const testCase = cases.find((c) => c.id === id);
  if (!testCase) return `${id} is not a test case in cases/ (check the ID, or sync the cases).`;
  if (testCase.review.status === "rejected") return `${id} was rejected in review, so it is not automated.`;
  if (automatedIds.includes(id)) return `${id} is already automated.`;
  if (!AUTOMATABLE_LEVELS.has(testCase.level)) {
    return `${id} has level ${testCase.level}. This suite automates api, ui and e2e cases; ${testCase.level} cases belong elsewhere.`;
  }
  return null;
}

export const branchFor = (id: string, issue: number): string => `automate/${id.toLowerCase()}-issue-${issue}`;

/** The brief Claude works from: the case, the exact title and tag, and where the rules are. */
export function renderBrief(testCase: TestCase): string {
  const title = `${testCase.id}: ${testCase.title}`;
  return `# Automate ${testCase.id}

Write one Playwright test for this test case.

\`\`\`yaml
${stringify(testCase).trimEnd()}
\`\`\`

## Rules

- Follow CLAUDE.md ("Writing a test") and docs/requirements.md. Read tests/fixtures.ts,
  src/lib/seed.ts, src/api/ and src/pages/ first, and reuse what is there.
- Title the test exactly "${title}" and tag it \`{ tag: ["@${testCase.priority}"] }\`. Add \`@smoke\` only if it
  is read-only and works against the live app.
- Put it in the spec file for its area (create \`tests/api/\` or \`tests/web/\` files as needed).
- Seed its own data with \`seed.project()\`. Never rely on other tests or demo data.
- If the case cannot be automated exactly as written, adapt it, explain how in a comment above the
  test, and never change what it expects.
- If the app does not behave as the case expects, do not weaken the test. Leave it failing and say
  so in your summary: it may be an app defect.
- Run \`npm run lint\`, \`npm run typecheck\`, \`npm test\`, \`npm run guard\`, \`npm run cases:check\` and
  \`npx playwright test --grep "${testCase.id}"\` before you finish.
- When everything passes, run the pull request script named in your prompt. It re-runs the checks,
  then commits, pushes and opens the pull request. Never commit or push any other way.
- End with a short summary: files changed, how the test seeds data, and any adaptation.
`;
}
