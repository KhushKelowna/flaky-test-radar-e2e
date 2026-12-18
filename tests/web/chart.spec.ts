import { seedIds, suiteName } from "../../src/data/test-data.ts";
import { dailyRuns, utcDay } from "../../src/lib/seed.ts";
import { expect, test } from "../fixtures.ts";

// Pass-rate chart (REQ-DASH-001, 008). Each test seeds its own project on the local app.

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

test("TC-DASH-001: Home page shows a daily pass-rate line chart for 30 days", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  const now = new Date();
  const days = Array.from({ length: 30 }, (_, daysAgo) => ({ daysAgo, passed: 3, failed: daysAgo % 3 === 0 ? 1 : 0 }));
  await project.upload(dailyRuns(days, { suite: suiteName(), branch: "main", now, ids: seedIds() }));

  await dashboard.goto({ project: project.slug });

  await expect(dashboard.passRateChart).toBeVisible();
  await expect(dashboard.chartLine.first()).toBeVisible();
  const points = await dashboard.readChartPoints();
  expect(points.map((p) => p.date)).toEqual(days.map((d) => isoDate(utcDay(now, d.daysAgo))).reverse());
});

test("TC-DASH-002: Daily pass rate leaves skipped results out", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  await project.upload(
    dailyRuns([{ daysAgo: 1, passed: 6, failed: 2, skipped: 2 }], { suite: suiteName(), branch: "main", now: new Date(), ids: seedIds() }),
  );

  await dashboard.goto({ project: project.slug });

  const points = await dashboard.readChartPoints();
  expect(points.map((p) => p.percent)).toEqual([75]);
});

test("TC-DASH-003: Results are grouped into days in UTC", { tag: ["@P3"] }, async ({ seed, dashboard }) => {
  // Adapted: the case names fixed dates, which leave the 30-day window over time. We use the same
  // times of day (23:30 and 00:30 UTC) on the two days before today.
  const project = await seed.project();
  const now = new Date();
  await project.upload(
    dailyRuns(
      [
        { daysAgo: 2, at: "23:30", passed: 1 },
        { daysAgo: 1, at: "00:30", failed: 1 },
      ],
      { suite: suiteName(), branch: "main", now, ids: seedIds() },
    ),
  );

  await dashboard.goto({ project: project.slug });

  expect(await dashboard.readChartPoints()).toEqual([
    { date: isoDate(utcDay(now, 2)), percent: 100 },
    { date: isoDate(utcDay(now, 1)), percent: 0 },
  ]);
});

test("TC-DASH-004: Results older than 30 days are left off the chart", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  const now = new Date();
  await project.upload(
    dailyRuns(
      [
        { daysAgo: 31, passed: 1 },
        { daysAgo: 29, passed: 1 },
      ],
      { suite: suiteName(), branch: "main", now, ids: seedIds() },
    ),
  );

  await dashboard.goto({ project: project.slug });

  const dates = (await dashboard.readChartPoints()).map((p) => p.date);
  expect(dates).toContain(isoDate(utcDay(now, 29)));
  expect(dates).not.toContain(isoDate(utcDay(now, 31)));
});

test("TC-DASH-005: One day of results shows a message and the day's value", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  const now = new Date();
  await project.upload(dailyRuns([{ daysAgo: 3, passed: 3, failed: 1 }], { suite: suiteName(), branch: "main", now, ids: seedIds() }));

  await dashboard.goto({ project: project.slug });

  // The app's wording: "The trend line appears once a second day has results."
  await expect(dashboard.sparseDataNote).toContainText(/second day|two days/);
  await expect(dashboard.singleDayLabel).toHaveText(`${isoDate(utcDay(now, 3))}: 75%`);
});

test("TC-DASH-006: Two days of results draw a line with no message", { tag: ["@P2"] }, async ({ seed, dashboard }) => {
  const project = await seed.project();
  await project.upload(
    dailyRuns(
      [
        { daysAgo: 2, passed: 2 },
        { daysAgo: 1, passed: 1, failed: 1 },
      ],
      { suite: suiteName(), branch: "main", now: new Date(), ids: seedIds() },
    ),
  );

  await dashboard.goto({ project: project.slug });

  await expect(dashboard.chartLine).toHaveCount(1);
  await expect(dashboard.chartLine).toHaveAttribute("d", /^M[\d.]+,[\d.]+ L[\d.]+,[\d.]+$/);
  await expect(dashboard.sparseDataNote).toBeHidden();
  await expect(dashboard.singleDayLabel).toBeHidden();
});
