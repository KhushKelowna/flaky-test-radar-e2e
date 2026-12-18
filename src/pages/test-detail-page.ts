import type { Locator, Page } from "@playwright/test";

export interface StripCell {
  testId: string;
  colour: string;
  text: string;
}

/** `/tests/<id>`: one test's score, result strip and latest failure (REQ-DASH-003, 004). */
export class TestDetailPage {
  readonly name: Locator;
  readonly score: Locator;
  readonly resultStrip: Locator;
  readonly results: Locator;
  readonly latestFailure: Locator;
  readonly latestFailureRun: Locator;
  readonly backToDashboard: Locator;

  constructor(private readonly page: Page) {
    this.name = page.getByTestId("test-name");
    this.score = page.getByTestId("test-score");
    this.resultStrip = page.getByTestId("result-strip");
    this.results = this.resultStrip.getByTestId(/^result-(passed|failed|skipped)$/);
    this.latestFailure = page.getByTestId("latest-failure");
    this.latestFailureRun = page.getByTestId("latest-failure-run");
    this.backToDashboard = page.getByTestId("back-to-dashboard");
  }

  async goto(testId: string): Promise<void> {
    await this.page.goto(`/tests/${encodeURIComponent(testId)}`);
    await this.name.waitFor();
  }

  /** The path this page lives at, to check navigation without hard-coding a URL. */
  static pathFor(testId: string): RegExp {
    return new RegExp(`/tests/${testId.replace(/[^\w-]/g, "")}$`);
  }

  /** Each strip cell, left to right, with its background colour and its visible and screen-reader text. */
  async readStrip(): Promise<StripCell[]> {
    return this.results.evaluateAll((cells) =>
      cells.map((cell) => ({
        testId: cell.getAttribute("data-testid") ?? "",
        colour: getComputedStyle(cell).backgroundColor,
        text: cell.textContent?.trim() ?? "",
      })),
    );
  }
}
