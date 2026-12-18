import type { AndroidDriver } from "../../mobile/android.ts";

/**
 * React Native exposes `testID` as the Android resource-id, so every mobile locator starts from
 * the same ids as the web's data-testid (REQ-MOB-004, REQ-GUARD-004).
 */
export abstract class MobileScreen {
  constructor(protected readonly driver: AndroidDriver) {}

  protected byTestId(id: string) {
    return this.driver.$(`android=new UiSelector().resourceId("${id}")`);
  }

  protected allByTestIdPrefix(prefix: string) {
    return this.driver.$$(`android=new UiSelector().resourceIdMatches("^${prefix}.*")`);
  }

  /** Scrolls the screen's scrollable view until the element with this id is on screen. */
  protected scrollTo(id: string) {
    return this.driver.$(
      `android=new UiScrollable(new UiSelector().scrollable(true).instance(0)).scrollIntoView(new UiSelector().resourceId("${id}"))`,
    );
  }

  /** Every resource-id on the current screen, without duplicates. */
  async testIds(): Promise<string[]> {
    const source = await this.driver.getPageSource();
    const ids = [...source.matchAll(/resource-id="([^"]+)"/g)].map((m) => m[1] ?? "").filter((id) => id && !id.includes(":id/"));
    return [...new Set(ids)];
  }
}
