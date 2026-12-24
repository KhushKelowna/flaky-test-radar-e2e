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

- **REQ-GUARD-001:** No hard waits: `waitForTimeout`, `setTimeout` (also from
  `timers/promises`, under any name) or a `sleep` helper. Wait for a locator, a response or a web-first assertion instead.
- **REQ-GUARD-002:** No skipped or focused tests: `.skip`, `.only` or `.fixme` on `test`, `it` or
  `describe`, or `.skip` and `.fixme` on `testInfo` or `test.info()`.
- **REQ-GUARD-003:** No hard-coded test data: no string literal passed to `fill`, `type`,
  `pressSequentially` or `selectOption` (building a list with `Array(n).fill(...)` is fine), and no
  absolute `http(s)://` URL. Values come from
  `src/data/` or from the app's read API, and the base URL comes from the Playwright config.
- **REQ-GUARD-004:** Locators in `tests/` go through page objects in `src/pages/`. Tests do not call
  `page.locator`, `page.getByTestId` or other `page.getBy…` methods directly.
- **REQ-GUARD-005:** Lines that are comments are ignored, so a rule can be explained in a comment.
  Text that only looks like a comment, such as `/*` inside the string `"src/*.ts"`, does not hide
  the code after it.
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
  the smoke tests find data, as they do on the live app. The app's own `db:seed-demo` adds the
  project `demo-shop`, which the dashboard opens on.
- **REQ-SEED-007:** Tests of what happens without a demo project use a second copy of the app, on its
  own database with no demo project and the `C` collation. `.github/scripts/start-no-demo-app.sh`
  starts it and prints `NO_DEMO_BASE_URL` and `NO_DEMO_DATABASE_URL`. Without them such a test fails
  with a message saying so. It is never skipped.
- **REQ-SEED-008:** A test that changes data other tests read, such as refreshing the demo project,
  lives in `tests/last/` and runs as the project `demo-refresh`, after every other web test. It
  refreshes with `RADAR_SEED_DEMO_CMD` (the app's `db:seed-demo` script), never against the live app.

## Automation PRs (`REQ-AUTO`)

Label a test case issue `automate` and Claude writes the Playwright test and opens a pull request.

- **REQ-AUTO-001:** The workflow runs only when the label is `automate` and the person who added it
  is the repository owner. Anyone can open an issue on a public repo; only the owner can spend
  Claude's time on it.
- **REQ-AUTO-002:** The issue names exactly one test case ID, in the issue form's "Test case ID"
  field or in the title. The workflow reads only that ID from the issue; the rest of the issue text
  never reaches Claude's prompt.
- **REQ-AUTO-003:** The workflow refuses, with a comment on the issue, a case that does not exist, was
  rejected in review, is already automated, or has a level this suite cannot automate (`unit`,
  `mobile`).
- **REQ-AUTO-004:** Claude gets a brief with the case's YAML and the repo's rules, runs against a
  local copy of the app, and may only read, edit and write files, run the repo's checks and
  Playwright, and run one pull request script that the workflow copied out of the repo (so Claude
  cannot change it). It has no other way to push, comment or open pull requests, and it has a turn
  limit.
- **REQ-AUTO-005:** The pull request script re-runs lint, typecheck, unit tests, guard, `cases:check`
  and the new test against the local app. Only if all pass does it push and open a pull request that
  names the case, closes the issue on merge, and is opened as the Claude GitHub App so CI runs on it.
  It pushes through the `origin` remote, the only URL the action gives the App token for.
  The workflow then checks on GitHub that the pull request exists. A human reviews and merges every
  PR.
- **REQ-AUTO-006:** If anything fails, the workflow comments on the issue with the step that failed
  and a link to the run, and opens no pull request.
- **REQ-AUTO-007:** Claude authenticates with the `CLAUDE_CODE_OAUTH_TOKEN` secret (the owner's Claude
  plan), never a pay-per-use API key.

## Self-healing locators (`REQ-HEAL`)

When the app renames a data-testid, the nightly run notices and Claude opens a pull request that
updates the page objects. A human still reviews and merges it.

- **REQ-HEAL-001:** Every night, and when the owner labels an issue `heal`, the `@smoke` tests run
  against the live app and their results go to the radar.
- **REQ-HEAL-002:** If they fail, the run lists the data-testids that failed tests waited for and that
  no live page has any more. A test that passed on a retry is healthy. A failure with no missing
  data-testid is not healed: it is reported to a human.
- **REQ-HEAL-003:** Claude gets a brief with each broken id, the tests that used it, the three most
  similar live ids (shared words in the id and visible text) and a snapshot of every visible
  data-testid on the live pages, with its tag and text.
- **REQ-HEAL-004:** Claude may edit only files in `src/pages/`, and the pull request script refuses
  any change except data-testid strings inside `getByTestId(...)`: no tests, assertions or waits.
  It checks the changed paths in bash first, so the TypeScript check is main's own.
- **REQ-HEAL-005:** The script re-runs lint, typecheck, guard and the smoke tests against the live
  app, moves `app-under-test.json` to the app's main so the regression suite tests the renamed ids,
  pushes through `origin` and opens the pull request. The workflow checks on GitHub that it exists.
  Any failure is reported on the issue, or in a new issue for a scheduled run.
- **REQ-HEAL-006:** Claude uses the `CLAUDE_CODE_OAUTH_TOKEN` secret, with a turn limit, and runs
  only when something is broken, so a green night costs nothing.

## Mobile tests (`REQ-MOB-E2E`)

- **REQ-MOB-E2E-001:** Mobile tests drive the Expo app on an Android emulator through Appium
  (UiAutomator2) and WebdriverIO, from Playwright Test as the `android` project, so they follow the
  same title, tag and traceability rules as the web tests.
- **REQ-MOB-E2E-002:** The app under test is a release APK built from the commit in
  `app-under-test.json`, so its JavaScript is bundled and no Metro server is needed.
- **REQ-MOB-E2E-003:** Screen objects find elements by resource-id, which React Native sets from
  `testID`, so mobile and web share ids. Tests run one at a time on one emulator.
- **REQ-MOB-E2E-004:** The app reads the live app's API, so mobile tests only read. They run nightly
  and on pull requests that change the mobile suite.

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
