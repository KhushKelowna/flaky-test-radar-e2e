# flaky-test-radar-e2e

Playwright and Appium automation for [Flaky Test Radar](https://flaky-test-radar.vercel.app),
written and maintained with Claude Code. Every test automates a test case from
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
| `tests/` | Playwright tests, one per test case (`tests/api`, `tests/web`, `tests/mobile` for Appium) |
| `app-under-test.json` | The app commit the regression suite runs against |
| `src/pages/` | Page objects (and `src/pages/mobile/` screen objects). The only place locators live |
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

It works: issues #5, #6 and #7 became Claude's PRs
[#10](https://github.com/KhushKelowna/flaky-test-radar-e2e/pull/10),
[#12](https://github.com/KhushKelowna/flaky-test-radar-e2e/pull/12) and
[#16](https://github.com/KhushKelowna/flaky-test-radar-e2e/pull/16) (TC-INGEST-002, 003 and 010),
each in 5 to 7 turns, with green CI. It took three runs to get there; see "Where Claude got it wrong".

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

The demo was a real locator change: [flaky-test-radar#14](https://github.com/KhushKelowna/flaky-test-radar/pull/14)
renamed the filter button's id from `filter-apply` to `filters-submit` and deployed. TC-DASH-017
failed against the live app, the heal run ranked `filters-submit` first, and Claude opened
[#15](https://github.com/KhushKelowna/flaky-test-radar-e2e/pull/15): one page object line plus the
app pin. CI was green and it merged.

## Mobile: Appium on an Android emulator

The Expo app is tested with Appium (UiAutomator2) driven by WebdriverIO, from Playwright Test as a
second project, `android`. So mobile tests use the same `TC-…` titles, tags, read API client and
`cases:check` as the web tests (TC-MOB-001, 002, 004, 008).

- React Native exposes `testID` as the Android resource-id, so screen objects in
  `src/pages/mobile/` find elements by the same ids as the web's `data-testid` (REQ-MOB-004).
- [`mobile.yml`](.github/workflows/mobile.yml) builds a release APK from the app at
  `app-under-test.json` (Expo prebuild and Gradle, about 10 minutes), boots an API 34 emulator and
  runs the tests nightly and on PRs that touch the mobile suite. The app reads the live API, so the
  tests only read.

```bash
npm install -g appium && appium driver install uiautomator2
appium &                                   # with an emulator or device connected
ANDROID_APP=/path/to/app-release.apk npm run e2e:android
```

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
(cd .app && npm ci && npm run db:deploy && npm run db:seed-demo && npm run build && npm start -- -p 3000 &)
# When the app answers on port 3000, start a second copy without a demo project on port 3001:
export $(.github/scripts/start-no-demo-app.sh | grep '^NO_DEMO_')

BASE_URL=http://localhost:3000 RADAR_REGISTER_CMD="npm --prefix .app run -s project:register --" \
  RADAR_SEED_DEMO_CMD="npm --prefix .app run -s db:seed-demo" npm run e2e
```

## Bugs the suite found

The first regression run failed on three test cases. All three were real defects in the app, fixed
in [flaky-test-radar#13](https://github.com/KhushKelowna/flaky-test-radar/pull/13):

| Test case | Defect |
| --- | --- |
| TC-DASH-010 | Tests with "Not enough data" took places in the top 10 list |
| TC-GEN-005 | The dashboard's home link had no `data-testid` |
| TC-MOB-009 | Project order depended on the database collation (`alpha` after `Zeta`) |

A later run, for requirements the app gained since, found one more:

| Test case | Defect |
| --- | --- |
| TC-DASH-028 | A long failure message scrolls sideways, but only Chromium's own behaviour let the keyboard reach it |

## How this was built with Claude Code

Everything here was written in Claude Code sessions, one milestone per pull request, reviewed and
merged by a human:

| Milestone | Pull requests |
| --- | --- |
| 1. Scaffold, guardrail hook, Docker, smoke tests against the live app | #1 |
| 2. Regression suite against the app in Docker, results to the radar | #2, #3 |
| 3. Label an issue `automate`, Claude opens a PR with the test | #4, #8, #9 |
| 4. Nightly live run and self-healing locator PRs | #11, #15 |
| 5. Appium suite for the Expo app on Android | #13 |
| 6. This README | this PR |

What made it work:

- **Rules in the repo, not in the prompt.** [CLAUDE.md](CLAUDE.md) holds the conventions, and
  [docs/requirements.md](docs/requirements.md) gives every tooling behaviour an ID that unit tests
  name. Claude reads both at the start of every session, including the ones in GitHub Actions.
- **Hooks that say no.** A `PreToolUse` hook rejects a bad test before it is written, and CI runs
  the same rules, so a guardrail is code, not a request.
- **Traceability end to end.** App requirement, then a test case in spec-to-test-cases, then a test
  titled with that case's ID. `cases:check` fails CI if a test traces to nothing.
- **Claude in CI with narrow tools.** The automate and heal workflows give Claude a brief, a short
  list of allowed tools, a turn limit and one read-only script that re-checks everything and opens
  the PR. Claude never gets a free hand with git or GitHub, and only the owner's label starts it.
- **No API bill.** The action runs on the owner's Claude plan (`CLAUDE_CODE_OAUTH_TOKEN`), and a
  green night never starts Claude at all.

## Where Claude got it wrong

Claude Code wrote most of this, and it was wrong often enough that every change went through tests,
CI and a human. The mistakes worth knowing about:

| What Claude did | What happened | Fix |
| --- | --- | --- |
| Opened the automate PR in a workflow step after the Claude action | The action revokes its GitHub App token when it ends, so the push failed with "Invalid username or token". The issue comment then said the checks failed, which was wrong: they had passed | #8: Claude runs a read-only PR script inside its own session |
| Pushed that branch to `https://github.com/...` | The action gives git the token only for origin's URL (`x-access-token@github.com`), so the second run had no credential. Found by reading the action's source and reproducing its credential helper locally | #9: push through `origin` |
| Started two Appium sessions on one emulator | UiAutomator2 crashed, and the emulator step then waited an hour for the background Appium process | #13: one worker, and Appium stops on exit |
| Read a card's text with `getText` on Android | A React Native card is a View, which has no text, so TC-MOB-004 got an empty string | Look for the message's own text |
| Read the Android screen once to compare ids | Android lists only what is on screen, so ids below the fold were "missing" | Read before and after scrolling |
| Wrote a guardrail regex for hard-coded test data | It also blocked `Array(49).fill("passed")`, which is not test data | A lookbehind, with tests written first |
| Counted the page's interactive elements for TC-GEN-006 | Next.js keeps the previous route's DOM hidden, so hidden elements were counted twice | Count only visible elements |
| Checked test tags from Playwright's JSON report | The JSON reporter drops the `@` from tags, so every tag looked wrong | Restore the `@` when reading the report |
| Pressed Tab in Chromium to check that a scrolling box can be reached | The test passed on an app version without the fix, because Chromium makes such boxes reachable by itself. Found by running the new tests against that old version | The test also requires a tab stop in the page itself, and then found a real defect |
| Took the first regression failures for test bugs | Three were real app defects ("Bugs the suite found") | Fixed in the app, and the pin moved to the fix |
| Pushed a CLAUDE.md fix after the PR had already merged | The fix missed the merge | A follow-up PR (#3). Now: never push to a merged branch |
| Made the heal demo a real rename on the live app | Every open PR's smoke check went red until the heal PR merged | Expected for the demo, but in a real team the rename and the e2e change ship together |

## Roadmap

All six milestones are done, plus an accessibility check: TC-DASH-019 runs axe-core's colour
contrast rule (`@axe-core/playwright`) on the home and test detail pages. Next ideas: automating
the remaining test cases through `automate` issues, and an iOS run of the mobile suite (TC-MOB-003).
