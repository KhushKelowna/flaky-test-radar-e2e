#!/usr/bin/env bash
# Re-checks Claude's change and opens the pull request (REQ-AUTO-005).
#
# automate.yml copies this script out of the repo (so Claude cannot edit it), fills in the
# placeholders, and lets Claude run only that copy. It runs inside Claude's session because the
# Claude App token, which makes CI run on the new PR, is revoked when the action ends.
set -euo pipefail

CASE_ID="__CASE_ID__"
BRANCH="__BRANCH__"
ISSUE_NUMBER="__ISSUE_NUMBER__"
REPO="__REPO__"
RUN_URL="__RUN_URL__"
cd "__WORKSPACE__"

if [ -z "$(git status --porcelain -- tests src)" ]; then
  echo "No change in tests/ or src/ yet. Write the test first." >&2
  exit 1
fi

echo "== Re-running every check =="
npm run lint
npm run typecheck
npm test
npm run guard
npm run cases:check
npx playwright test --grep "$CASE_ID" --reporter=list
if ! npx playwright test --list --grep "$CASE_ID" | grep -q "$CASE_ID:"; then
  echo "No test titled \"$CASE_ID: ...\" was found." >&2
  exit 1
fi

echo "== Opening the pull request =="
git config user.name "claude[bot]"
git config user.email "noreply@anthropic.com"
git checkout -B "$BRANCH"
git add tests src
git commit -m "test: automate $CASE_ID (#$ISSUE_NUMBER)" \
  -m "Written by Claude Code from issue #$ISSUE_NUMBER in $RUN_URL" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>"
git push "https://github.com/$REPO.git" "HEAD:refs/heads/$BRANCH"

{
  echo "Automates **$CASE_ID**. Closes #$ISSUE_NUMBER."
  echo
  echo "Claude Code wrote this test from the case's YAML in the [automate workflow run]($RUN_URL)."
  echo "Before opening this PR, the workflow re-ran lint, typecheck, unit tests, guard, cases:check and the new test against the app at \`app-under-test.json\`."
  echo
  echo "## Files"
  echo
  git diff --stat HEAD~1 | sed 's/^/    /'
  echo
  echo "Review the test against the case: does it check what the case expects, and is any adaptation explained?"
  echo
  echo "🤖 Generated with [Claude Code](https://claude.com/claude-code)"
} > reports/pr-body.md

url="$(gh api "repos/$REPO/pulls" -f title="test: automate $CASE_ID" -f head="$BRANCH" -f base=main -F body=@reports/pr-body.md --jq .html_url)"
gh api "repos/$REPO/issues/$ISSUE_NUMBER/comments" -f body="Claude opened $url for $CASE_ID." > /dev/null
echo "Opened $url"
