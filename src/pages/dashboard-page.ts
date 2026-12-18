import type { Locator, Page } from "@playwright/test";

export interface DashboardFilters {
  project?: string;
  branch?: string;
}

/**
 * `/dashboard`, which the specs call the home page: pass-rate chart and top 10 flaky tests
 * (REQ-DASH-001, 002, 005). Every locator uses a data-testid from the app (REQ-GEN-003).
 */
export class DashboardPage {
  readonly title: Locator;
  readonly projectFilter: Locator;
  readonly branchFilter: Locator;
  readonly applyFilters: Locator;
  readonly passRateChart: Locator;
  readonly flakyTable: Locator;
  readonly rows: Locator;
  readonly rowLinks: Locator;
  readonly emptyFlaky: Locator;
  readonly emptyRuns: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("dashboard-title");
    this.projectFilter = page.getByTestId("filter-project");
    this.branchFilter = page.getByTestId("filter-branch");
    this.applyFilters = page.getByTestId("filter-apply");
    this.passRateChart = page.getByTestId("pass-rate-chart");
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

  /** Branch names offered by the filter, without the "All branches" option. */
  async branchOptions(): Promise<string[]> {
    const values = await this.branchFilter.locator("option").evaluateAll((options) =>
      options.map((option) => (option instanceof HTMLOptionElement ? option.value : "")),
    );
    return values.filter((value) => value !== "");
  }
}
