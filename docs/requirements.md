# Requirements for this repo

These are the requirements for the automation suite itself. The app under test has its own
requirements (`REQ-DASH-…`, `REQ-MOB-…`), and every test traces to them through a test case from
[spec-to-test-cases](https://github.com/KhushKelowna/spec-to-test-cases).

Tests in `src/**/*.test.ts` name the ID they check, e.g. `REQ-GUARD-001: flags waitForTimeout`.

## Test cases (`REQ-CASE`)

- **REQ-CASE-001:** `npm run cases:sync` copies the test case YAML files from spec-to-test-cases at
  the commit pinned in `cases/SOURCE.json`. `npm run cases:sync -- <sha>` moves the pin.
- **REQ-CASE-002:** Synced test cases are validated at the boundary. A file that does not match the
  expected shape fails the sync with the file name and the problem.
- **REQ-CASE-003:** Every Playwright test title starts with the ID of an existing test case,
  followed by `: ` and that case's title exactly, e.g. `TC-MOB-012: Tests endpoint for an unknown project returns 404`.
- **REQ-CASE-004:** Every Playwright test carries a tag for its case's priority (`@P1`, `@P2`,
  `@P3`) and no other priority tag.
- **REQ-CASE-005:** A test case is automated by at most one Playwright test.
- **REQ-CASE-006:** A test case whose `review.status` is `rejected` is not automated.
- **REQ-CASE-007:** `npm run cases:check` fails on any problem in REQ-CASE-003 to 006 and prints how
  many cases are automated, per area.

## Guardrails (`REQ-GUARD`)

These apply to every file in `tests/` and `src/pages/`. Claude Code enforces them while editing
(a `PreToolUse` hook) and CI enforces them on every pull request (`npm run guard`).

- **REQ-GUARD-001:** No hard waits: `waitForTimeout`, `setTimeout` or a `sleep` helper. Wait for a
  locator, a response or a web-first assertion instead.
- **REQ-GUARD-002:** No skipped or focused tests: `.skip`, `.only` or `.fixme` on `test`, `it` or
  `describe`.
- **REQ-GUARD-003:** No hard-coded test data: no string literal passed to `fill`, `type`,
  `pressSequentially` or `selectOption` (building a list with `Array(n).fill(...)` is fine), and no
  absolute `http(s)://` URL. Values come from
  `src/data/` or from the app's read API, and the base URL comes from the Playwright config.
- **REQ-GUARD-004:** Locators in `tests/` go through page objects in `src/pages/`. Tests do not call
  `page.locator`, `page.getByTestId` or other `page.getBy…` methods directly.
- **REQ-GUARD-005:** Lines that are comments are ignored, so a rule can be explained in a comment.
- **REQ-GUARD-006:** The hook blocks a Write or Edit whose new text breaks a rule, and tells Claude
  which rule and line. Files outside `tests/` and `src/pages/` are not checked.

## Seeded test data (`REQ-SEED`)

The regression suite runs against a local copy of the app, so tests can create the data they need.

- **REQ-SEED-001:** A test that needs data creates its own project, so tests never share data and
  can run in parallel. Projects are registered with `RADAR_REGISTER_CMD` (the app's
  `project:register` script) and filled through the app's own ingest API (`POST /api/runs`).
- **REQ-SEED-002:** Seeding refuses to run when `BASE_URL` points at the live app. Nothing in this
  repo writes to the live app.
- **REQ-SEED-003:** A seeded test run without `RADAR_REGISTER_CMD` fails with a message saying how to
  start the local app. It is never skipped.
- **REQ-SEED-004:** Seed reports are valid JUnit XML. Names, messages and run URLs are generated
  and synthetic, and text is XML-escaped.
- **REQ-SEED-005:** Scenario builders turn a description ("11 tests scoring 5% to 55%", "51 results
  with the newest failed", "runs on these days") into runs, using the app's documented scoring
  rules (REQ-SCORE-001 to 012) so the expected value is known before the upload.
- **REQ-SEED-006:** Before the suite runs against a local app, a baseline demo project is seeded so
  the smoke tests find data, as they do on the live app.

## CI (`REQ-CI`)

- **REQ-CI-001:** Every pull request runs lint, typecheck, unit tests, `guard` and `cases:check`.
- **REQ-CI-002:** Every pull request runs the `@smoke` tests in the official Playwright Docker image
  against the live app (`BASE_URL`, default https://flaky-test-radar.vercel.app). Smoke tests only
  read; they never upload data to the live app.
- **REQ-CI-003:** The HTML report and traces of a failed smoke or regression run are kept as a
  workflow artifact.
- **REQ-CI-004:** Every pull request and push to `main` runs the whole suite (regression) inside the
  Playwright Docker image against the app built at the commit pinned in `app-under-test.json`, with
  Postgres as a service container.
- **REQ-CI-005:** When the `FLAKY_RADAR_TOKEN` secret is set, regression results are uploaded to the
  live radar as project `flaky-test-radar-e2e`, so the radar tracks this suite's own flakiness. A
  failed upload warns but does not fail the job.
