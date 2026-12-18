/** Where seeded tests may run (REQ-SEED-001 to 003). */

export const LIVE_HOSTS = ["flaky-test-radar.vercel.app"] as const;

/** Returns why seeding is not allowed against this target, or null when it is. */
export function seedingProblem(baseURL: string | undefined, registerCommand: string | undefined): string | null {
  let host: string;
  try {
    host = new URL(baseURL ?? "").hostname.toLowerCase();
  } catch {
    return `BASE_URL "${baseURL ?? ""}" is not a URL. Seeded tests need the local app.`;
  }
  if ((LIVE_HOSTS as readonly string[]).includes(host)) {
    return `BASE_URL is the live app (${host}). Seeded tests never write to it; run them against the local app.`;
  }
  if (!registerCommand?.trim()) {
    return "RADAR_REGISTER_CMD is not set, so this test cannot create its project. Start the local app as described in the README (\"Run the regression suite\").";
  }
  return null;
}

/** A project slug the app accepts (a-z, 0-9, -), from a label such as a test case ID. */
export function projectSlug(label: string, suffix: string): string {
  return `${label}-${suffix}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
