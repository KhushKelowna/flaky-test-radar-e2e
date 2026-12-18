import type { Page } from "@playwright/test";

export interface InteractiveElement {
  tag: string;
  testId: string | null;
  text: string;
  href: string | null;
  method: string | null;
}

const INTERACTIVE = "a, button, input, select, textarea, form, [role=button], [role=link], [role=tab], [role=checkbox]";

/**
 * Whole-page checks that are not about one element: every interactive element and form on the
 * page (REQ-GEN-001, REQ-GEN-003). Kept in a page object so tests stay free of raw locators.
 */
export class PageAudit {
  constructor(private readonly page: Page) {}

  /**
   * Interactive elements a user can see. Next.js keeps the previous route's DOM hidden after a
   * client-side navigation, so hidden elements are left out.
   */
  async interactiveElements(): Promise<InteractiveElement[]> {
    return this.page.locator(INTERACTIVE).evaluateAll((elements) =>
      elements.filter((element) => element.tagName === "FORM" || element.checkVisibility()).map((element) => ({
        tag: element.tagName.toLowerCase(),
        testId: element.getAttribute("data-testid"),
        text: (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
        href: element.getAttribute("href"),
        method: element instanceof HTMLFormElement ? element.method : null,
      })),
    );
  }

  /** Every visible element with a data-testid, with its tag and text, for healing (REQ-HEAL-003). */
  async testIdElements(): Promise<{ testId: string; tag: string; text: string }[]> {
    return this.page.locator("[data-testid]").evaluateAll((elements) =>
      elements
        .filter((e) => e.checkVisibility())
        .map((e) => ({
          testId: e.getAttribute("data-testid") ?? "",
          tag: e.tagName.toLowerCase(),
          text: (e.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
        })),
    );
  }

  /** Every data-testid on the page, in document order, without duplicates. */
  async testIds(): Promise<string[]> {
    const ids = await this.page
      .locator("[data-testid]")
      .evaluateAll((elements) => elements.filter((e) => e.checkVisibility()).map((e) => e.getAttribute("data-testid") ?? ""));
    return [...new Set(ids)];
  }
}
