import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { Rgb } from "../lib/contrast.ts";

export interface ContrastViolation {
  /** CSS selector of the element, as axe reports it. */
  target: string;
  /** axe's explanation, with the measured and required contrast ratios. */
  summary: string;
}

export interface TextColours {
  text: string;
  colour: Rgb;
  background: Rgb;
}

export interface InteractiveElement {
  tag: string;
  testId: string | null;
  text: string;
  href: string | null;
  method: string | null;
}

export interface ScrollArea {
  /** The element's data-testid, or its tag and class when it has none. */
  name: string;
  /**
   * The page itself lets Tab stop here: the area has a tabindex, or something inside it takes the
   * focus. Chromium also stops at a scroll area without either, but not every browser does.
   */
  tabStop: boolean;
  /** Tab moved the focus to the area or to something inside it. */
  reached: boolean;
  /** How far the right arrow key scrolled it, in pixels. */
  scrolledBy: number;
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

  async setColourScheme(colorScheme: "light" | "dark"): Promise<void> {
    await this.page.emulateMedia({ colorScheme });
  }

  /** The page's own background colour. */
  async backgroundColour(): Promise<Rgb> {
    return (await this.textColours("body"))[0]?.background ?? [255, 255, 255];
  }

  /** Every text drawn in an SVG chart, which axe-core's contrast rule does not check. */
  async chartTextColours(): Promise<TextColours[]> {
    return this.textColours("svg[role=img] text");
  }

  /** Text colour and the first solid background behind it. A canvas turns any CSS colour into RGB. */
  private async textColours(selector: string): Promise<TextColours[]> {
    return this.page.locator(selector).evaluateAll((elements) => {
      const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("No canvas to read colours with");
      const rgba = (css: string): [number, number, number, number] => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = css;
        context.fillRect(0, 0, 1, 1);
        const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
        return [r, g, b, a];
      };
      return elements.map((element) => {
        const style = getComputedStyle(element);
        const [r, g, b] = rgba(element instanceof SVGElement ? style.fill : style.color);
        let background: [number, number, number] = [255, 255, 255];
        for (let e: Element | null = element; e; e = e.parentElement) {
          const [br, bg, bb, alpha] = rgba(getComputedStyle(e).backgroundColor);
          if (alpha === 255) {
            background = [br, bg, bb];
            break;
          }
        }
        return { text: (element.textContent ?? "").trim().slice(0, 80), colour: [r, g, b] as const, background };
      });
    });
  }

  async setWidth(width: number): Promise<void> {
    await this.page.setViewportSize({ width, height: 800 });
  }

  /**
   * Every visible area that scrolls sideways, and what the keyboard can do with it (REQ-DASH-010).
   * Tabs through the whole page once, and presses the right arrow key the first time the focus is in
   * an area.
   */
  async sidewaysScrollAreas(): Promise<ScrollArea[]> {
    const marker = "data-e2e-scroll-area";
    const found = await this.page.locator("body *").evaluateAll((elements, [attribute, interactive]) => {
      const areas = elements.filter(
        (e) => e.checkVisibility() && e.scrollWidth > e.clientWidth && ["auto", "scroll"].includes(getComputedStyle(e).overflowX),
      );
      areas.forEach((area, index) => area.setAttribute(attribute, String(index)));
      return areas.map((area) => ({
        name: area.getAttribute("data-testid") ?? `${area.tagName.toLowerCase()}.${area.className}`,
        tabStop: area.getAttribute("tabindex") === "0" || area.querySelector(`${interactive}, [tabindex="0"]`) !== null,
      }));
    }, [marker, INTERACTIVE] as const);
    const areas = found.map((area): ScrollArea => ({ ...area, reached: false, scrolledBy: 0 }));
    const stops = await this.page.locator(`${INTERACTIVE}, [tabindex="0"], [${marker}]`).count();

    for (let stop = 0; stop < stops; stop += 1) {
      await this.page.keyboard.press("Tab");
      const index = await this.page.evaluate(
        (attribute) => document.activeElement?.closest(`[${attribute}]`)?.getAttribute(attribute) ?? null,
        marker,
      );
      const area = index === null ? undefined : areas[Number(index)];
      if (!area || area.reached) continue;
      area.reached = true;
      const element = this.page.locator(`[${marker}="${index}"]`);
      const before = await element.evaluate((e) => e.scrollLeft);
      await this.page.keyboard.press("ArrowRight");
      // Scrolling is animated, so wait until it starts. If it never does, scrolledBy stays 0.
      await this.page
        .waitForFunction(([selector, left]) => (document.querySelector(selector)?.scrollLeft ?? 0) > left, [`[${marker}="${index}"]`, before] as const, { timeout: 2_000 })
        .catch(() => undefined);
      area.scrolledBy = (await element.evaluate((e) => e.scrollLeft)) - before;
    }
    return areas;
  }

  /**
   * Colour contrast violations on the current page, from axe-core's `color-contrast` rule, which
   * checks the WCAG 2 AA minimum ratios (REQ-DASH-007). Automated checks can't judge text over
   * images or gradients, so axe reports those as "incomplete" and they are not counted here.
   */
  async contrastViolations(): Promise<ContrastViolation[]> {
    const results = await new AxeBuilder({ page: this.page }).withRules(["color-contrast"]).analyze();
    return results.violations.flatMap((violation) =>
      violation.nodes.map((node) => ({ target: node.target.join(" "), summary: node.failureSummary ?? violation.help })),
    );
  }
}
