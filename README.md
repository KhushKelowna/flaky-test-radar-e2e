# flaky-test-radar-e2e

Playwright automation for [Flaky Test Radar](https://flaky-test-radar.vercel.app), written and
maintained with Claude Code. Every test automates a test case from
[spec-to-test-cases](https://github.com/KhushKelowna/spec-to-test-cases), which traces back to a
requirement line in the app's specs:

```
app spec (REQ-MOB-006)  →  test case (TC-MOB-012)  →  Playwright test "TC-MOB-012: …"
```

Part of an AI-first QA portfolio: [the app under test](https://github.com/KhushKelowna/flaky-test-radar),
[AI test design](https://github.com/KhushKelowna/spec-to-test-cases), and this repo.

## What is here

| Path | What |
| --- | --- |
| `cases/` | Test cases synced from spec-to-test-cases at a pinned commit |
| `tests/` | Playwright tests, one per test case (`tests/api`, `tests/web`) |
| `app-under-test.json` | The app commit the regression suite runs against |
| `src/pages/` | Page objects. The only place locators live |
| `src/api/` | Client for the app's read API, with zod-validated responses |
| `src/data/` | Test data. Tests never hard-code values |
| `src/lib/seed.ts` | Scenario builders: "11 tests scoring 5% to 55%" becomes JUnit uploads |
| `src/lib/` | Guardrails and traceability checks, unit-tested with Vitest |
| `.claude/` | Claude Code hook that blocks hard waits, skipped tests and hard-coded data |

## Guardrails

The same rules run in two places: a Claude Code `PreToolUse` hook stops Claude from writing a bad
test, and `npm run guard` stops anyone else in CI. See [docs/requirements.md](docs/requirements.md).

| Rule | Blocks |
| --- | --- |
| REQ-GUARD-001 | `waitForTimeout`, `setTimeout`, `sleep` |
| REQ-GUARD-002 | `.skip`, `.only`, `.fixme` |
| REQ-GUARD-003 | String literals in `fill`/`type`/`selectOption`, absolute URLs |
| REQ-GUARD-004 | `page.locator` / `page.getBy…` in tests instead of page objects |

## Automation PRs: label an issue, get a test

```
issue "Automate TC-INGEST-002"  ──label `automate`──▶  workflow  ──▶  Claude writes the test  ──▶  workflow re-checks  ──▶  PR
```

1. Open an issue with the **Automate a test case** form and give one test case ID.
2. The repo owner adds the `automate` label. Nobody else's label starts it (REQ-AUTO-001).
3. [`automate.yml`](.github/workflows/automate.yml) reads only the ID from the issue, refuses cases
   that are unknown, rejected, already automated or not `api`/`ui`/`e2e`, and writes a brief with
   the case's YAML ([`src/lib/automate.ts`](src/lib/automate.ts)).
4. It starts the app under test, then runs Claude Code with the
   [Claude Code GitHub Action](https://github.com/anthropics/claude-code-action) on the owner's
   Claude plan (`CLAUDE_CODE_OAUTH_TOKEN`, no API billing). Claude can read, edit and run the checks
   and Playwright, nothing else, and the guardrail hook still applies.
5. Claude opens the PR only through a read-only copy of
   [`open-automate-pr.sh`](.github/scripts/open-automate-pr.sh), which re-runs every check and the
   new test first, then pushes and opens the PR as the Claude GitHub App so CI runs on it. The
   workflow then confirms the PR exists. A failure is reported on the issue instead.
6. A human reviews and merges.

## Self-healing locators: the nightly run

```
nightly smoke vs live  ──fails──▶  which data-testids are gone?  ──▶  Claude edits page objects  ──▶  re-check  ──▶  heal PR
```

1. [`nightly.yml`](.github/workflows/nightly.yml) runs the smoke tests against the live app every
   night (07:17 UTC) and uploads the results to the radar. The owner can also start it by
   labelling an issue `heal`.
2. If tests fail, it snapshots every visible `data-testid` on the live pages
   ([`scripts/live-testids.ts`](scripts/live-testids.ts)) and finds the ids that failed tests
   waited for and that are gone ([`src/lib/heal.ts`](src/lib/heal.ts)). A failure that is not a
   missing id goes to a human as an issue; Claude is not started.
3. Claude gets a brief with each broken id, the tests that used it and the most similar live ids.
   It may edit only `src/pages/`.
4. A read-only copy of [`open-heal-pr.sh`](.github/scripts/open-heal-pr.sh) refuses any change but
   data-testid strings in `getByTestId(...)`, re-runs the checks and the smoke tests against the
   live app, moves `app-under-test.json` to the app's main, and opens the PR.
5. A human checks that each new id belongs to the element that does the same job, and merges.

A green night never starts Claude, so it costs nothing.

## Two suites

| Suite | Runs against | Data | When |
| --- | --- | --- | --- |
| Smoke (`@smoke`) | The live app | Reads the demo data, never writes | Every PR |
| Regression (all tests) | The app built at `app-under-test.json`, with Postgres | Each test creates its own project and uploads JUnit reports through the app's ingest API | Every PR and push to `main` |

Seeded tests refuse to run against the live app (REQ-SEED-002), and they fail with instructions
rather than skip when the local app is missing (REQ-SEED-003). Regression results go to the live
radar as the project `flaky-test-radar-e2e`, so the radar tracks this suite's own flakiness.

## Run it

```bash
npm ci
npx playwright install chromium
npm run e2e:smoke                 # read-only smoke tests against the live app
npm run cases:check               # which test cases are automated
docker build -t radar-e2e . && docker run --rm radar-e2e
```

### Run the regression suite

```bash
docker run -d --name radar-db -p 5432:5432 -e POSTGRES_USER=radar -e POSTGRES_PASSWORD=radar -e POSTGRES_DB=radar_e2e postgres:16
git clone https://github.com/KhushKelowna/flaky-test-radar .app
git -C .app checkout "$(node -p 'require("./app-under-test.json").commit')"
export DATABASE_URL=postgresql://radar:radar@localhost:5432/radar_e2e
(cd .app && npm ci && npm run db:deploy && npm run build && npm start -- -p 3000 &)

BASE_URL=http://localhost:3000 RADAR_REGISTER_CMD="npm --prefix .app run -s project:register --" npx playwright test
```

## Bugs the suite found

The first regression run failed on three test cases. All three were real defects in the app, fixed
in [flaky-test-radar#13](https://github.com/KhushKelowna/flaky-test-radar/pull/13):

| Test case | Defect |
| --- | --- |
| TC-DASH-010 | Tests with "Not enough data" took places in the top 10 list |
| TC-GEN-005 | The dashboard's home link had no `data-testid` |
| TC-MOB-009 | Project order depended on the database collation (`alpha` after `Zeta`) |

## Roadmap

1. Scaffold, guardrail hook, Docker, PR smoke tests against the live app
2. Regression suite against the app in Docker, results uploaded to the radar
3. Label a test case issue `automate` and Claude opens a PR with the test
4. Nightly run; when a locator breaks, Claude opens a "heal" PR (done)
5. Appium suite for the Expo app on an Android emulator
6. How this was built with Claude Code, and where Claude got it wrong
