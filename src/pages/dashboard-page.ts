import type { Locator, Page } from "@playwright/test";

export interface DashboardFilters {
  project?: string;
  branch?: string;
}

export interface FlakyRow {
  name: string;
  suite: string;
  score: string;
  label: string;
  lastFailure: string;
}

export interface ChartPoint {
  date: string;
  percent: number;
}

/**
 * `/dashboard`, which the specs call the home page: pass-rate chart and top 10 flaky tests
 * (REQ-DASH-001, 002, 005). Every locator starts from a data-testid in the app (REQ-GEN-003).
 */
export class DashboardPage {
  readonly title: Locator;
  readonly filters: Locator;
  readonly projectFilter: Locator;
  readonly branchFilter: Locator;
  readonly applyFilters: Locator;
  readonly passRateChart: Locator;
  readonly chartPoints: Locator;
  readonly chartLine: Locator;
  readonly singleDayLabel: Locator;
  readonly sparseDataNote: Locator;
  readonly flakyTable: Locator;
  readonly rows: Locator;
  readonly rowLinks: Locator;
  readonly emptyFlaky: Locator;
  readonly emptyRuns: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("dashboard-title");
    this.filters = page.getByTestId("filters");
    this.projectFilter = page.getByTestId("filter-project");
    this.branchFilter = page.getByTestId("filter-branch");
    this.applyFilters = page.getByTestId("filters-submit");
    this.passRateChart = page.getByTestId("pass-rate-chart");
    this.chartPoints = this.passRateChart.locator("circle");
    this.chartLine = this.passRateChart.locator("path");
    this.singleDayLabel = page.getByTestId("pass-rate-single-label");
    this.sparseDataNote = page.getByTestId("pass-rate-note");
    this.flakyTable = page.getByTestId("flaky-table");
    this.rows = this.flakyTable.getByTestId("flaky-row");
    this.rowLinks = this.flakyTable.getByTestId("flaky-row-link");
    this.emptyFlaky = page.getByTestId("empty-flaky");
    this.emptyRuns = page.getByTestId("empty-runs");
  }

  async goto(filters: DashboardFilters = {}): Promise<void> {
    const query = new URLSearchParams();
    if (filters.project) query.set("project", filters.project);
    if (filters.branch) query.set("branch", filters.branch);
    const search = query.size > 0 ? `?${query.toString()}` : "";
    await this.page.goto(`/dashboard${search}`);
    await this.title.waitFor();
  }

  /** Opens a dashboard link someone shared, filters included (REQ-DASH-005). */
  async gotoShared(url: string): Promise<void> {
    await this.page.goto(url);
    await this.title.waitFor();
  }

  async reload(): Promise<void> {
    await this.page.reload();
    await this.title.waitFor();
  }

  /** Chooses filters in the form and submits it, as a user would. */
  async applyFilter(filters: DashboardFilters): Promise<void> {
    if (filters.project) await this.projectFilter.selectOption(filters.project);
    if (filters.branch) await this.branchFilter.selectOption(filters.branch);
    await this.applyFilters.click();
    await this.page.waitForURL((url) => (!filters.branch || url.searchParams.get("branch") === filters.branch));
    await this.title.waitFor();
  }

  /** Project names offered by the filter, in order. */
  async projectOptions(): Promise<string[]> {
    return (await this.projectFilter.locator("option").allTextContents()).map((name) => name.trim());
  }

  /** Branch names offered by the filter, without the "All branches" option. */
  async branchOptions(): Promise<string[]> {
    const values = await this.branchFilter.locator("option").evaluateAll((options) =>
      options.map((option) => (option instanceof HTMLOptionElement ? option.value : "")),
    );
    return values.filter((value) => value !== "");
  }

  /** The top list as text, row by row. */
  async readRows(): Promise<FlakyRow[]> {
    await this.flakyTable.waitFor();
    return this.rows.evaluateAll((rows) =>
      rows.map((row) => {
        const cells = [...row.querySelectorAll("td")];
        const link = cells[0]?.querySelector("[data-testid='flaky-row-link']");
        return {
          name: link?.textContent?.trim() ?? "",
          suite: cells[0]?.querySelector("div")?.textContent?.trim() ?? "",
          score: cells[1]?.textContent?.trim() ?? "",
          label: cells[2]?.textContent?.trim() ?? "",
          lastFailure: cells[3]?.textContent?.trim() ?? "",
        };
      }),
    );
  }

  /** Each point on the pass-rate chart, from its tooltip: "2026-12-10: 75% of 8 results passed". */
  async readChartPoints(): Promise<ChartPoint[]> {
    const titles = await this.chartPoints.locator("title").allTextContents();
    return titles.map((title) => {
      const match = /^(\d{4}-\d{2}-\d{2}): (\d+)%/.exec(title);
      if (!match) throw new Error(`Unexpected chart point title: ${title}`);
      return { date: match[1] ?? "", percent: Number(match[2]) };
    });
  }
}
