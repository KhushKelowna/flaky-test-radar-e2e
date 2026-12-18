/**
 * Starts an Appium session on the Android emulator with the Expo app (REQ-MOB-E2E-001).
 * Input (environment): ANDROID_APP, the path to the app's APK; APPIUM_HOST and APPIUM_PORT
 * (default: Appium on this machine, port 4723).
 */
import { remote } from "webdriverio";

export type AndroidDriver = Awaited<ReturnType<typeof remote>>;

export const APP_PACKAGE = "com.khushkelowna.flakytestradar";

export async function startAndroidSession(): Promise<AndroidDriver> {
  const app = process.env.ANDROID_APP;
  if (!app) throw new Error("Set ANDROID_APP to the Flaky Test Radar APK to run the mobile tests (see README).");
  return remote({
    hostname: process.env.APPIUM_HOST ?? "127.0.0.1",
    port: Number(process.env.APPIUM_PORT ?? 4723),
    logLevel: "warn",
    connectionRetryTimeout: 240_000,
    capabilities: {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:app": app,
      "appium:appPackage": APP_PACKAGE,
      "appium:appWaitActivity": "*",
      // A fresh install per session, so no saved project or offline data leaks between tests.
      "appium:fullReset": false,
      "appium:noReset": false,
      "appium:newCommandTimeout": 240,
      "appium:uiautomator2ServerLaunchTimeout": 120_000,
      "appium:adbExecTimeout": 120_000,
    },
  });
}
