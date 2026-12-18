#!/usr/bin/env bash
# Re-checks Claude's heal and opens the pull request (REQ-HEAL-004, 005).
#
# nightly.yml copies this script out of the repo (so Claude cannot edit it), fills in the
# placeholders, and lets Claude run only that copy, inside Claude's session, because the Claude
# App token is revoked when the action ends.
set -euo pipefail

BRANCH="__BRANCH__"
REPO="__REPO__"
RUN_URL="__RUN_URL__"
APP_REPO="__APP_REPO__"
APP_SHA="__APP_SHA__"
cd "__WORKSPACE__"

# Checked in bash first: only page objects may change, so the TypeScript check below and the
# code it imports are the ones from main.
changed="$(git status --porcelain --untracked-files=all | cut -c4-)"
if [ -z "$changed" ]; then
  echo "No change yet. Change the data-testids in src/pages/ first." >&2
  exit 1
fi
if echo "$changed" | grep -vqE '^src/pages/[^/]+\.ts$'; then
  echo "A heal may only change files in src/pages/. Changed:" >&2
  echo "$changed" >&2
  exit 1
fi

echo "== Re-running every check =="
npx tsx scripts/heal-check.ts
npm run lint
npm run typecheck
npm run guard
npx playwright test --grep @smoke --reporter=list

echo "== Opening the pull request =="
ids="$(git diff --unified=0 -- src/pages | grep -E '^\+' | grep -v '^+++' | grep -oE "getByTestId\\(\"[^\"]+\"\\)" | sed -E 's/getByTestId\("(.*)"\)/\1/' | sort -u | paste -sd, -)"
# The regression suite runs against the pinned app, so the pin moves to the app that renamed them.
printf '{\n  "repo": "%s",\n  "commit": "%s"\n}\n' "$APP_REPO" "$APP_SHA" > app-under-test.json
git checkout -B "$BRANCH"
git add src/pages app-under-test.json
git -c user.name="claude[bot]" -c user.email="noreply@anthropic.com" commit -q \
  -m "fix(heal): use the app's new data-testids ($ids)" \
  -m "Healed by Claude Code after the nightly run against the live app failed: $RUN_URL" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>"
# Through origin: the action gives git the Claude App token only for origin's URL.
git push origin "HEAD:refs/heads/$BRANCH"

{
  echo "The nightly run against the live app failed because data-testids changed. Claude Code healed the page objects in the [nightly run]($RUN_URL)."
  echo
  echo "Before opening this PR, the run checked that only data-testid strings in \`src/pages/\` changed, then re-ran lint, typecheck, guard and the smoke tests against the live app. It also moved \`app-under-test.json\` to $APP_REPO@${APP_SHA:0:7} (the app's main), so the regression suite tests the app that has the new ids."
  echo
  echo "## Change"
  echo
  echo '```diff'
  git diff HEAD~1 -- src/pages
  echo '```'
  echo
  echo "Review: does each new id belong to the element that does the same job? If the app lost a feature instead, close this PR and file a defect."
  echo
  echo "🤖 Generated with [Claude Code](https://claude.com/claude-code)"
} > reports/heal-pr-body.md

url="$(gh api "repos/$REPO/pulls" -f title="fix(heal): use the app's new data-testids" -f head="$BRANCH" -f base=main -F body=@reports/heal-pr-body.md --jq .html_url)"
echo "Opened $url"
