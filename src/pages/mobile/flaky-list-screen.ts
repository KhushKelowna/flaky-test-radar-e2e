import { MobileScreen } from "./mobile-screen.ts";

const ROW_PREFIX = "flaky-row-";

/** The app's first screen: project chips and the flakiest tests (REQ-MOB-001, 003). */
export class FlakyListScreen extends MobileScreen {
  get list() {
    return this.byTestId("flaky-table");
  }

  get projectFilter() {
    return this.byTestId("filter-project");
  }

  projectChip(slug: string) {
    return this.byTestId(`filter-project-${slug}`);
  }

  /** Waits until the list of tests has loaded, which can take a while on a cold emulator. */
  async waitForList(): Promise<void> {
    await this.list.waitForDisplayed({ timeout: 90_000 });
    await this.allByTestIdPrefix(ROW_PREFIX)[0]?.waitForDisplayed({ timeout: 30_000 });
  }

  async selectProject(slug: string): Promise<void> {
    const chip = this.projectChip(slug);
    await chip.waitForDisplayed({ timeout: 30_000 });
    await chip.click();
    await this.driver.waitUntil(async () => (await chip.getAttribute("selected")) === "true", {
      timeout: 15_000,
      timeoutMsg: `Project ${slug} was not selected`,
    });
  }

  /** The test ids of the rows on screen, top to bottom. */
  async visibleTestIds(): Promise<string[]> {
    const rows = await this.allByTestIdPrefix(ROW_PREFIX);
    const ids: string[] = [];
    for (const row of rows) ids.push(((await row.getAttribute("resource-id")) ?? "").slice(ROW_PREFIX.length));
    return ids;
  }

  /** Waits until the first row on screen is this test, for example after switching projects. */
  async waitForFirstRow(testId: string): Promise<void> {
    await this.byTestId(`${ROW_PREFIX}${testId}`).waitForDisplayed({ timeout: 30_000 });
  }

  async openTest(testId: string): Promise<void> {
    const row = this.scrollTo(`${ROW_PREFIX}${testId}`);
    await row.waitForDisplayed({ timeout: 30_000 });
    await row.click();
  }
}
