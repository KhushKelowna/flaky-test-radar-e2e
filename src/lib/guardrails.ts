/**
 * Guardrails for test code (REQ-GUARD-001 to 006). Pure: the hook and `npm run guard` do the I/O.
 */

export type GuardRule = "REQ-GUARD-001" | "REQ-GUARD-002" | "REQ-GUARD-003" | "REQ-GUARD-004";

export interface Violation {
  rule: GuardRule;
  line: number;
  text: string;
  message: string;
}

interface Check {
  rule: GuardRule;
  pattern: RegExp;
  message: string;
  testsOnly?: boolean;
}

const CHECKS: readonly Check[] = [
  {
    rule: "REQ-GUARD-001",
    pattern: /\bwaitForTimeout\s*\(|\bsetTimeout\s*\(|\bsleep\s*\(/,
    message: "Hard wait. Wait for a locator, a response or a web-first assertion instead.",
  },
  {
    rule: "REQ-GUARD-002",
    pattern: /\b(?:test|it|describe)(?:\.describe)?\.(?:skip|only|fixme)\b/,
    message: "Skipped or focused test. Fix the test or the app; do not hide it.",
  },
  {
    rule: "REQ-GUARD-003",
    // Array(n).fill("x") builds a list and is not a form field, so it is allowed.
    pattern: /(?<!\bArray(?:<[^>]*>)?\([^()]*\))\.(?:fill|type|pressSequentially|selectOption)\(\s*["'`]|["'`]https?:\/\//,
    message: "Hard-coded test data. Take values from src/data/ or the read API, and URLs from the config.",
  },
  {
    rule: "REQ-GUARD-004",
    pattern: /\bpage\.(?:locator|getBy[A-Z]\w*|\$\$?)\s*\(/,
    message: "Locator in a test. Add it to a page object in src/pages/ and use that.",
    testsOnly: true,
  },
];

const normalise = (path: string) => path.replaceAll("\\", "/");

const isTestPath = (path: string) => /(?:^|\/)tests\/.+\.ts$/.test(normalise(path));

/** REQ-GUARD-006: only TypeScript under tests/ and src/pages/ is checked. */
export function isGuardedPath(path: string): boolean {
  return isTestPath(path) || /(?:^|\/)src\/pages\/.+\.ts$/.test(normalise(path));
}

/** REQ-GUARD-005: returns each line's code with comments removed, keeping line numbers. */
function codeLines(source: string): string[] {
  let inBlock = false;
  return source.split(/\r?\n/).map((raw) => {
    let line = raw;
    if (inBlock) {
      const end = line.indexOf("*/");
      if (end === -1) return "";
      inBlock = false;
      line = line.slice(end + 2);
    }
    if (line.trim().startsWith("//")) return "";
    const start = line.indexOf("/*");
    if (start !== -1) {
      const end = line.indexOf("*/", start + 2);
      if (end === -1) inBlock = true;
      line = line.slice(0, start) + (end === -1 ? "" : line.slice(end + 2));
    }
    return line;
  });
}

/** Returns every guardrail broken in `source`, by line and then by rule. */
export function checkSource(source: string, path: string): Violation[] {
  if (!isGuardedPath(path)) return [];
  const inTests = isTestPath(path);
  const violations: Violation[] = [];
  codeLines(source).forEach((code, index) => {
    for (const check of CHECKS) {
      if (check.testsOnly && !inTests) continue;
      if (check.pattern.test(code)) {
        violations.push({ rule: check.rule, line: index + 1, text: code.trim(), message: check.message });
      }
    }
  });
  return violations;
}

export function formatViolations(path: string, violations: readonly Violation[]): string {
  return violations.map((v) => `${path}:${v.line} ${v.rule} ${v.message}\n    ${v.text}`).join("\n");
}
