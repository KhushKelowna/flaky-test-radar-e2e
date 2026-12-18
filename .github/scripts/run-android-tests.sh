#!/usr/bin/env bash
# Runs inside the Android emulator step: starts Appium, waits for it, runs the mobile tests.
set -euo pipefail
appium --log-level info --log appium.log --log-timestamp &
APPIUM_PID=$!
# Stop Appium on exit, or the emulator step waits for it and never ends.
trap 'kill "$APPIUM_PID" 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do
  if curl -sf http://127.0.0.1:4723/status > /dev/null; then break; fi
  sleep 2
done
adb devices
# One emulator, so one test at a time: two Appium sessions on one device break each other.
npx playwright test --project android --workers 1
