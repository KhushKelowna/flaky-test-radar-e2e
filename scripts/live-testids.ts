/**
 * Snapshots every visible data-testid on the live app's pages for healing (REQ-HEAL-003).
 * Read-only. Input: BASE_URL (default: the live app), CHROMIUM_PATH (optional).
 * Output: reports/live-testids.json.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, request } from "@playwright/test";
import { ReadApi } from "../src/api/read-api.ts";
import type { SnapshotElement } from "../src/lib/heal.ts";
import { PageAudit } from "../src/pages/page-audit.ts";

const REPORTS = join(import.meta.dirname, "..", "reports");
const baseURL = process.env.BASE_URL ?? "https://flaky-test-radar.vercel.app";

async function main(): Promise<void> {
  await mkdir(REPORTS, { recursive: true });
  const api = new ReadApi(await request.newContext({ baseURL }));
  const { project, tests } = await api.projectWithTests();
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage({ baseURL });
  const audit = new PageAudit(page);
  const snapshot: SnapshotElement[] = [];

  // The pages are opened by URL and by load state, not through page objects' locators, because
  // those locators may be the broken ones.
  await page.goto(`/dashboard?project=${encodeURIComponent(project.slug)}`, { waitUntil: "networkidle" });
  snapshot.push(...(await audit.testIdElements()).map((e) => ({ page: "/dashboard", ...e })));
  const first = tests[0];
  if (first) {
    await page.goto(`/tests/${encodeURIComponent(first.testId)}`, { waitUntil: "networkidle" });
    snapshot.push(...(await audit.testIdElements()).map((e) => ({ page: "/tests/[id]", ...e })));
  }
  await browser.close();

  await writeFile(join(REPORTS, "live-testids.json"), `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`${snapshot.length} elements with a data-testid written to reports/live-testids.json.`);
}


main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
