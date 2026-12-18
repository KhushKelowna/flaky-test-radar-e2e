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
