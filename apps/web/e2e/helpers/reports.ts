import { expect, type Page } from "@playwright/test";

import { waitForApp } from "./app";

/** Locators and actions shared by the report specs. */

export type ReportKind = "summary" | "detailed" | "weekly";

/** The overall total of the current report, as the shell shows it. */
export const reportTotal = (page: Page) => page.getByTestId("report-total");

export async function openReport(page: Page, slug: string, kind: ReportKind, query = "") {
  await page.goto(`/w/${slug}/reports/${kind}${query ? `?${query}` : ""}`);
  await waitForApp(page);
  await expect(reportTotal(page)).toBeVisible();
}

/** Opens the range menu and picks a preset by its label ("Last week", "Custom…"). */
export async function setPreset(page: Page, label: string) {
  await page.getByRole("button", { name: /^Range:/ }).click();
  await page.getByRole("menuitem", { name: label, exact: true }).click();
}

/** The one "Filters" button of a report (its name carries the count once filters are on). */
export const filtersButton = (page: Page) => page.getByRole("button", { name: /^Filters/ });

/** Opens the filter set (a popover; a sheet on a phone) unless it is open already. */
export async function openFilters(page: Page) {
  const button = filtersButton(page);
  if ((await button.getAttribute("aria-expanded")) !== "true") await button.click();
}

/** Closes the filter set, so it covers nothing a test goes on to use. */
export async function closeFilters(page: Page) {
  const button = filtersButton(page);
  if ((await button.getAttribute("aria-expanded")) === "true") await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
}

/** Opens a filter ("Projects", "Tags", …) and toggles one of its options. */
export async function toggleFilter(page: Page, filter: string, option: string) {
  await openFilters(page);
  await page.getByRole("button", { name: new RegExp(`^${filter}:`) }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await page.keyboard.press("Escape");
  await closeFilters(page);
}

/** A select inside the filter set ("Billable", "Type", "Invoiced", "Tag mode"). */
export async function setFilterSelect(page: Page, name: string, option: string) {
  await openFilters(page);
  await page.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await closeFilters(page);
}

/** A report that is not one of the three tabs: Profit, Expenses, Audit, …, Exports, Shared reports. */
export async function openMoreReport(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Report views" })
    .getByRole("button", { name: /^More reports/ })
    .click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

/** What the "More reports" menu lists for this viewer. */
export async function moreReportNames(page: Page): Promise<string[]> {
  await page
    .getByRole("navigation", { name: "Report views" })
    .getByRole("button", { name: /^More reports/ })
    .click();
  const names = await page.getByRole("menuitem").allTextContents();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  return names;
}

/** Sets the grouping slots in order ("Client", "Project", …); unset slots stay as they are. */
export async function setGroupBy(page: Page, labels: string[]) {
  for (const [i, label] of labels.entries()) {
    await page.getByRole("combobox", { name: `Group by ${i + 1}` }).click();
    await page.getByRole("option", { name: label, exact: true }).click();
  }
}

/** A row of the grouped table by its label cell. */
export const groupRow = (page: Page, label: string) =>
  page.getByRole("row").filter({ has: page.getByRole("cell", { name: label, exact: true }) });

/** The duration the tracker's week section shows ("Week total: 1:30:00" → "1:30:00"). */
export async function trackerWeekTotal(page: Page): Promise<string> {
  // The value sits next to the label; read their common parent.
  const text = await page
    .getByText(/^Week total/)
    .first()
    .locator("..")
    .textContent();
  const match = text?.match(/(\d+:\d{2}(?::\d{2})?|\d+\.\d{2})/);
  if (!match) throw new Error(`No week total in "${text}"`);
  return match[1]!;
}

/** A Detailed report row by the entry's description. */
export const detailedRow = (page: Page, description: string) =>
  page.getByRole("row", { name: `Entry ${description}`, exact: true });
