# flaky-test-radar-e2e

Playwright (web and API) and Appium (mobile) automation for
[Flaky Test Radar](https://github.com/KhushKelowna/flaky-test-radar), written with Claude Code.
Tests automate the test cases designed in
[spec-to-test-cases](https://github.com/KhushKelowna/spec-to-test-cases).

## Source of truth

- `cases/` is a copy of the test case YAML at the commit in `cases/SOURCE.json`. Never edit it by
  hand. Change spec-to-test-cases, then run `npm run cases:sync -- <full-sha>`.
- `docs/requirements.md` holds this repo's own requirements (`REQ-CASE`, `REQ-GUARD`, `REQ-SEED`, `REQ-AUTO`, `REQ-HEAL`, `REQ-MOB-E2E`, `REQ-CI`).
  Update it first when tooling behaviour changes, and reference the IDs in unit test names.
- `app-under-test.json` pins the app commit the regression suite builds and tests.
- The app's requirements (`REQ-DASH-…`, `REQ-MOB-…`) live in the app repo's `specs/`.

## Writing a test

- One Playwright test per test case. Title it `<case id>: <case title>` exactly, and tag it with the
  case's priority plus `@smoke` if it is read-only and fast: `{ tag: ["@P1", "@smoke"] }`.
  `npm run cases:check` enforces this.
- Read the case's steps, expected results and assumptions before writing it. If the case cannot be
  automated as written (for example it seeds data that the target cannot take), adapt it, say how in
  a comment, and mention it in the PR. Never change what the case expects.
- Locators live in page objects in `src/pages/` and use `data-testid` (`getByTestId`). Tests use
  the fixtures in `tests/fixtures.ts`, never `page.locator` or `page.getBy…`.
- Test data comes from `src/data/` or from the app's read API (`src/api/read-api.ts`).
- Use web-first assertions and waits on locators or responses. Never a hard wait.
- Smoke tests run against the live app, so they only read. Never upload to the live app from a test.
- A test that needs data calls `seed.project()` and uploads runs built with `src/lib/seed.ts`. It
  never relies on data from another test or from the demo. Expected values come from the scenario
  (for example 3 flips in 20 commits is 15%), using the app's score rules in its `specs/`.
- When a test fails against the app, find out whether the test or the app is wrong before changing
  anything. A real app defect is fixed in the app repo, then `app-under-test.json` moves to the fix.

## Mobile tests

- `tests/mobile/` runs as the Playwright project `android` (Appium + WebdriverIO, `src/mobile/`).
  Screen objects live in `src/pages/mobile/` and find elements by resource-id (React Native
  `testID`). One test at a time on one emulator. CI runs them in `.github/workflows/mobile.yml`.
- Other jobs run `--project chromium` (plus `demo-refresh`, for tests that must run last), or `--grep` tags that only web tests have.

## Automation PRs

- `.github/workflows/automate.yml` runs Claude Code when the owner labels an issue `automate`. Claude
  works from `reports/automate-brief.md` (built by `scripts/automate-issue.ts`). It opens the PR only
  through a read-only copy of `.github/scripts/open-automate-pr.sh`, which re-runs every check first.
  That runs inside Claude's session because the action revokes the Claude App token when it ends.
- Keep the prompt free of issue text: only the validated case ID goes in (REQ-AUTO-002).
- The action uses `CLAUDE_CODE_OAUTH_TOKEN` (the owner's plan). Never switch it to an API key.

## Self-healing

- `.github/workflows/nightly.yml` runs the smoke tests against the live app nightly. If a data-testid
  is gone, Claude heals `src/pages/` from `reports/heal-brief.md` and opens the PR only through a
  read-only copy of `.github/scripts/open-heal-pr.sh`, which refuses anything but data-testid
  changes (REQ-HEAL-004). Never let a heal touch tests or assertions.

## Guardrails

A `PreToolUse` hook in `.claude/settings.json` blocks edits that add hard waits, `.skip`/`.only`/
`.fixme`, hard-coded test data or raw locators in tests (REQ-GUARD). Do not work around it: if a
rule blocks something legitimate, change `docs/requirements.md` and `src/lib/guardrails.ts` in a
PR and say why. CI runs the same check with `npm run guard`.

## Stack

- TypeScript (strict, ES modules, `tsx`), Playwright Test, Vitest, ESLint, `yaml`, `zod`,
  `webdriverio` (with Appium installed in CI only), `@axe-core/playwright` (accessibility checks). Node 22+.
- The Playwright version in `package.json`, `Dockerfile` and `.github/workflows/` must match.
- Pure logic goes in `src/lib/` with unit tests written first. Scripts in `scripts/` stay thin.
- No `any`. Validate external input (YAML, API responses, hook input) with zod at the boundary.

## Commands

- `npm run lint` / `npm run typecheck` / `npm test` / `npm run guard` / `npm run cases:check`
- `npm run e2e:smoke` runs the smoke tests against `BASE_URL` (default: the live app).
- `npx playwright test` with `BASE_URL` and `RADAR_REGISTER_CMD` set runs the regression suite
  against a local app (see README, "Run the regression suite").
- `CHROMIUM_PATH=/path/to/chrome` uses a local Chromium instead of `npx playwright install`.
- Run all of the checks before every commit. CI runs all of them.
- Never merge with CI red or still running.

## Git workflow

- One milestone per branch (`milestone-N/<topic>`) and PR. Small Conventional Commits
  (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`). Keep the `Co-Authored-By: Claude` trailer.
- PR descriptions list the test case and requirement IDs covered and how the change was verified.

## Where Claude should ask instead of guessing

- Relaxing a guardrail, or any test that writes to the live app.
- New dependencies beyond the stack above.
- Anything that would put real company data, tests or code in this repo. Everything is synthetic.
