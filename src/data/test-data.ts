import { randomBytes, randomInt, randomUUID } from "node:crypto";
import type { SeedIds } from "../lib/seed.ts";

/**
 * Test data lives here, not in tests (REQ-GUARD-003). Everything is generated and synthetic
 * (REQ-SEED-004), so runs never collide and no real names are stored.
 */

export const shortId = (): string => randomBytes(4).toString("hex");

export const unknownProjectSlug = (): string => `no-such-project-${randomUUID()}`;

export const unknownTestId = (): string => `does-not-exist-${randomUUID()}`;

/** Any origin a browser could send; the read API must allow all of them (REQ-MOB-008). */
export const foreignOrigin = (): string => `https://origin-${shortId()}.example`;

const ALPHANUMERIC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** A project token the app accepts: 40 letters and digits (REQ-INGEST-015). */
export const projectToken = (): string => Array.from({ length: 40 }, () => ALPHANUMERIC[randomInt(ALPHANUMERIC.length)]).join("");

export const commitSha = (): string => randomBytes(20).toString("hex");

export const ciRunUrl = (): string => `https://ci.example.com/runs/${randomInt(1, 1_000_000_000)}`;

export const seedIds = (): SeedIds => ({ commit: commitSha, runUrl: ciRunUrl });

const AREAS = ["cart", "checkout", "search", "profile", "billing", "catalog", "orders", "login"];
const ACTIONS = ["adds item", "applies coupon", "shows totals", "saves address", "filters results", "renders chart"];

const pick = <T>(list: readonly T[]): T => list[randomInt(list.length)] as T;

/** A synthetic suite name, e.g. `web/checkout-3fa2`. */
export const suiteName = (): string => `web/${pick(AREAS)}-${shortId()}`;

/** A synthetic test name, e.g. `applies coupon 91c0`. */
export const testName = (): string => `${pick(ACTIONS)} ${shortId()}`;

export const branchName = (): string => `feature/${pick(AREAS)}-${shortId()}`;

export const failureMessage = (): string => `expected ${randomInt(1, 9)} got ${randomInt(10, 99)} (${shortId()})`;

/** Names for TC-MOB-009: mixed case, so a case-sensitive sort would order them differently. */
export const mixedCaseProjectNames = (): [string, string, string] => {
  const id = shortId();
  return [`Zeta ${id}`, `alpha ${id}`, `Beta ${id}`];
};

/** The app's synthetic project, which the dashboard opens on when the URL names none (REQ-DASH-012). */
export const DEMO_PROJECT_SLUG = "demo-shop";

/** Names for TC-MOB-019, which databases with different collations would sort differently. */
export const collationProjectNames = (): string[] => {
  const id = shortId();
  return ["Zeta", "alpha", "Beta", "shop two", "shop-one", "Shopping"].map((name) => `${name} ${id}`);
};

/** A project name that sorts before every name that starts with a letter. */
export const earlyProjectName = (): string => `0 first ${shortId()}`;

/**
 * Names for TC-DASH-025 and 026: Beta and alpha, behind a number that gets smaller over time. So
 * they sort before the projects of earlier runs on the same database.
 */
export const firstProjectNames = (): { beta: string; alpha: string } => {
  const countdown = String(9_999_999_999_999 - Date.now()).padStart(13, "0");
  return { beta: `${countdown} Beta`, alpha: `${countdown} alpha` };
};

const NUL = "\0";

/** Text in reports and how the app must store it (TC-INGEST-058 to 063, 073, 074; REQ-INGEST-016). */
export const REPORT_TEXT = {
  decimal: { xml: "shows today&#39;s total", stored: "shows today's total" },
  lineBreak: { xml: "expected 2&#10;got 3", stored: "expected 2\ngot 3" },
  hexadecimal: { xml: "caf&#xE9; menu opens", stored: "café menu opens" },
  escapedReference: { xml: "escapes &amp;#39; in titles", stored: "escapes &#39; in titles" },
  referenceInJson: "escapes &#39; in titles",
  nulInMessage: { sent: `expected 2${NUL} got 3`, stored: "expected 2 got 3" },
  nulInTitle: { sent: `applies${NUL} coupon`, stored: "applies coupon" },
  nulReference: { xml: "applies&#0; coupon", stored: "applies coupon" },
} as const;

const ESC = "\u001b";

/** Failure messages with terminal colour codes (TC-INGEST-082, 083; REQ-INGEST-013). */
export const COLOURED_MESSAGE = {
  sent: `${ESC}[31mexpected${ESC}[39m 2, ${ESC}[1;32mreceived${ESC}[0m 3`,
  stored: "expected 2, received 3",
} as const;

export const colouredLongMessage = (): { sent: string; stored: string } => {
  const stored = shortId().repeat(250); // 2,000 characters, the most the app stores
  return { sent: `${ESC}[31m${stored}${ESC}[39m`, stored };
};

/** Run URLs the app must refuse (TC-INGEST-075; REQ-INGEST-003). */
export const NOT_WEB_ADDRESSES = ["javascript:alert(1)", "data:text/html,hello", "ftp://ci.example.com/runs/1", "ci.example.com/runs/1"] as const;

export const httpRunUrl = (): string => ciRunUrl().replace("https://", "http://");

/** Projects of a Playwright report, as in the example of REQ-INGEST-010. */
export const BROWSERS = ["chromium", "firefox"] as const;

/** `value` with a NUL character at the end (TC-INGEST-064). */
export const withNul = (value: string): string => `${value}${NUL}`;

/** 500 characters without a space, so it cannot wrap (TC-DASH-028). */
export const unbrokenMessage = (): string => shortId().repeat(63).slice(0, 500);

/** A token no project has, as named in TC-INGEST-003 (REQ-INGEST-001). */
export const WRONG_TOKEN = "wrong-token-0000000000000000000000";

/**
 * Controls that both the web and the mobile app have, by their shared id (TC-MOB-008). REQ-MOB-004
 * does not list them, so this is the mapping the test assumes: the project filter, the list of
 * tests, and the detail's name, score, result strip, latest failure and its CI run link.
 */
export const sharedControlIds = {
  list: ["filter-project", "flaky-table"],
  detail: ["test-name", "test-score", "result-strip", "latest-failure", "latest-failure-run"],
} as const;
