#!/usr/bin/env bash
# Runs inside the Android emulator step: starts Appium, waits for it, runs the mobile tests.
set -euo pipefail
appium --log-level info --log appium.log --log-timestamp &
for _ in $(seq 1 60); do
  if curl -sf http://127.0.0.1:4723/status > /dev/null; then break; fi
  sleep 2
done
adb devices
npx playwright test --project android
