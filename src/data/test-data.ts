import { randomUUID } from "node:crypto";

/**
 * Test data lives here, not in tests (REQ-GUARD-003). Read-only smoke tests take real values from
 * the app's read API; values that must not exist are generated so they never collide with real data.
 */
export const unknownProjectSlug = (): string => `no-such-project-${randomUUID()}`;

export const unknownTestId = (): string => `does-not-exist-${randomUUID()}`;

/** Any origin a browser could send; the read API must allow all of them (REQ-MOB-008). */
export const foreignOrigin = (): string => `https://origin-${randomUUID().slice(0, 8)}.example`;
