import { MobileScreen } from "./mobile-screen.ts";

/** A test's score, label, result strip and latest failure (REQ-MOB-002). */
export class TestDetailScreen extends MobileScreen {
  get name() {
    return this.byTestId("test-name");
  }

  get score() {
    return this.byTestId("test-score");
  }

  get resultStrip() {
    return this.byTestId("result-strip");
  }

  get results() {
    return this.allByTestIdPrefix("result-(passed|failed|skipped)");
  }

  get latestFailure() {
    return this.byTestId("latest-failure");
  }

  get latestFailureRun() {
    return this.scrollTo("latest-failure-run");
  }

  /** Whether some text on screen is exactly this, for values that have no id (the label badge). */
  async showsText(text: string): Promise<boolean> {
    const quoted = text.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
    return this.driver.$(`android=new UiSelector().text("${quoted}")`).isDisplayed();
  }

  async waitForLoaded(): Promise<void> {
    await this.name.waitForDisplayed({ timeout: 60_000 });
  }
}
