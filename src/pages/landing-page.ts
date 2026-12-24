import type { Locator, Page } from "@playwright/test";

/** `/`: what the product does, with a preview of the flaky test list. */
export class LandingPage {
  readonly title: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("hero-title");
  }

  async goto(): Promise<void> {
    await this.page.goto("/");
    await this.title.waitFor();
  }
}
