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
    pattern: /\bwaitForTimeout\s*\(|\bsetTimeout\s*\(|\bsleep\s*\(|["'](?:node:)?timers\/promises["']/,
    message: "Hard wait. Wait for a locator, a response or a web-first assertion instead.",
  },
  {
    rule: "REQ-GUARD-002",
    pattern: /\b(?:test|it|describe)(?:\.describe)?\.(?:skip|only|fixme)\b|\b(?:testInfo|test\.info\(\))\.(?:skip|fixme)\b/,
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

/** After one of these, or at the start, a `/` opens a regular expression rather than dividing. */
const BEFORE_REGEX = /(?:^|[(,=:[!&|?{};>+*%~^-]|\b(?:return|typeof|case|await|yield))\s*$/;

/**
 * REQ-GUARD-005: the source without its comments, with the same line breaks. It reads strings,
 * templates and regular expressions as one piece, so a slash and a star inside one ("src/*.ts")
 * never starts a comment. A comment after code on the same line stays: only comment lines are ignored.
 */
function withoutComments(source: string): string {
  let out = "";
  let line = ""; // the kept text of the current line
  const templates: number[] = []; // open braces inside each `${...}` we are in
  const keep = (text: string) => {
    out += text;
    const newline = text.lastIndexOf("\n");
    line = newline === -1 ? line + text : text.slice(newline + 1);
  };
  /** The end of the template text that starts at `from`: after its backtick or its next `${`. */
  const templateEnd = (from: number): number => {
    for (let j = from; j < source.length; j++) {
      if (source[j] === "\\") j++;
      else if (source[j] === "`") return j + 1;
      else if (source.startsWith("${", j)) {
        templates.push(0);
        return j + 2;
      }
    }
    return source.length;
  };

  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i, i + 2);
    const char = source.charAt(i);
    let end = i + 1;
    if (rest === "/*") {
      const close = source.indexOf("*/", i + 2);
      end = close === -1 ? source.length : close + 2;
      keep(source.slice(i, end).replace(/[^\n]/g, ""));
      i = end;
      continue;
    }
    if (rest === "//") {
      const newline = source.indexOf("\n", i);
      end = newline === -1 ? source.length : newline;
      if (line.trim() !== "") keep(source.slice(i, end));
      i = end;
      continue;
    }
    if (char === '"' || char === "'") {
      while (end < source.length && source[end] !== char && source[end] !== "\n") end += source[end] === "\\" ? 2 : 1;
      if (source[end] === char) end++;
    } else if (char === "`") {
      end = templateEnd(i + 1);
    } else if (char === "/" && BEFORE_REGEX.test(line)) {
      const regex = /^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\//.exec(source.slice(i, i + 1000));
      if (regex) end = i + regex[0].length;
    } else if (templates.length > 0 && (char === "{" || char === "}")) {
      const depth = templates.pop() ?? 0;
      if (char === "{") templates.push(depth + 1);
      else if (depth > 0) templates.push(depth - 1);
      else end = templateEnd(i + 1);
    }
    keep(source.slice(i, end));
    i = end;
  }
  return out;
}

/** Returns every guardrail broken in `source`, by line and then by rule. */
export function checkSource(source: string, path: string): Violation[] {
  if (!isGuardedPath(path)) return [];
  const inTests = isTestPath(path);
  const violations: Violation[] = [];
  const code = withoutComments(source);
  const lines = code.split("\n");
  for (const check of CHECKS) {
    if (check.testsOnly && !inTests) continue;
    const seen = new Set<number>();
    for (const match of code.matchAll(new RegExp(check.pattern, "g"))) {
      const index = code.slice(0, match.index).split("\n").length - 1;
      if (seen.has(index)) continue;
      seen.add(index);
      violations.push({ rule: check.rule, line: index + 1, text: (lines[index] ?? "").trim(), message: check.message });
    }
  }
  violations.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
  return violations;
}

export function formatViolations(path: string, violations: readonly Violation[]): string {
  return violations.map((v) => `${path}:${v.line} ${v.rule} ${v.message}\n    ${v.text}`).join("\n");
}
