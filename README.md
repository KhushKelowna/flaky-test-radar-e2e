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
| `src/pages/` | Page objects. The only place locators live |
| `src/api/` | Client for the app's read API, with zod-validated responses |
| `src/data/` | Test data. Tests never hard-code values |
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

## Run it

```bash
npm ci
npx playwright install chromium
npm run e2e:smoke                 # read-only smoke tests against the live app
npm run cases:check               # which test cases are automated
docker build -t radar-e2e . && docker run --rm radar-e2e
```

## Roadmap

1. Scaffold, guardrail hook, Docker, PR smoke tests against the live app
2. Regression suite against the app in Docker, results uploaded to the radar
3. Label a test case issue `automate` and Claude opens a PR with the test
4. Nightly run; when a locator breaks, Claude opens a "heal" PR explaining the fix
5. Appium suite for the Expo app on an Android emulator
6. How this was built with Claude Code, and where Claude got it wrong
