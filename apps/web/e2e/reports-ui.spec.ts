import type { Locator } from "@playwright/test";

import { expect, test } from "./fixtures";
import { waitForApp } from "./helpers/app";
import {
  openMoreReport,
  openReport,
  reportTotal,
  setFilterSelect,
  setGroupBy,
  toggleFilter,
} from "./helpers/reports";
import { addManualEntry, createProject } from "./helpers/tracker";

/**
 * How the reports look and are laid out (docs/UI.md, "Reports"): one filter
 * row, three tabs and a menu, the Summary's one surface, dense tables. What
 * the reports compute is in reports.spec.ts.
 */

const style = (locator: Locator, property: string) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error("not on screen");
  return rect;
};

test.describe("reports ui", { tag: "@nightly" }, () => {
  test("report filters are one row: the range, a Filters button with its count, and removable chips", async ({
    page,
    freshUser,
    trackerPage,
  }) => {
    await trackerPage();
    await createProject(page, "Web");
    await addManualEntry(page, { description: "Site work", start: "00:05", duration: "1" });
    await openReport(page, freshUser.slug, "summary");

    // Nothing but the range and one button until a filter is set.
    const filters = page.getByRole("button", { name: /^Filters/ });
    await expect(filters).toHaveAccessibleName("Filters");
    await expect(page.getByRole("button", { name: /^Projects:/ })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Active filters" })).toHaveCount(0);
    const range = page.getByRole("button", { name: /^Range:/ });
    expect(Math.abs((await box(range)).y - (await box(filters)).y)).toBeLessThanOrEqual(1);

    // The whole filter set opens from it; a choice writes the URL as before.
    await toggleFilter(page, "Projects", "Web");
    await expect(page).toHaveURL(/projectIds=/);
    await expect(filters).toHaveAccessibleName("Filters, 1 active");
    const chips = page.getByRole("list", { name: "Active filters" });
    await expect(chips.getByRole("listitem")).toHaveText(["Projects: Web"]);
    expect(Math.abs((await box(chips)).y - (await box(filters)).y)).toBeLessThanOrEqual(4);

    await setFilterSelect(page, "Billable", "Billable only");
    await expect(page).toHaveURL(/billable=yes/);
    await expect(chips.getByRole("listitem")).toHaveText(["Projects: Web", "Billable only"]);
    await expect(filters).toHaveAccessibleName("Filters, 2 active");

    // A chip takes its filter off.
    await chips.getByRole("button", { name: "Remove filter: Projects" }).click();
    await expect(page).not.toHaveURL(/projectIds=/);
    await expect(chips.getByRole("listitem")).toHaveText(["Billable only"]);
    // Back at once: the chip's change must not linger as the pending query.
    await page.goBack();
    await expect(chips.getByRole("listitem")).toHaveText(["Projects: Web", "Billable only"]);

    // On a phone the same button opens the sheet.
    await page.setViewportSize({ width: 375, height: 800 });
    await page.getByRole("button", { name: /^Filters/ }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet.getByRole("button", { name: /^Projects:/ })).toBeVisible();
    expect((await box(sheet)).width).toBe(375);
  });

  test("a filter the viewer is not offered shows no chip", async ({ page, demoUser }) => {
    // A link from a manager can carry a Users filter; a member is pinned to themselves
    // and has no Users filter to take off.
    await demoUser("member1");
    await openReport(
      page,
      "demo",
      "summary",
      "userIds=00000000-0000-4000-8000-000000000000&billable=yes",
    );
    await expect(
      page.getByRole("list", { name: "Active filters" }).getByRole("listitem"),
    ).toHaveText(["Billable only"]);
    await expect(page.getByRole("button", { name: /^Filters/ })).toHaveAccessibleName(
      "Filters, 1 active",
    );
  });

  test("report tabs are three, with the other reports in a menu that keeps the query", async ({
    page,
    freshUser,
  }) => {
    await openReport(page, freshUser.slug, "summary", "preset=last-week");
    const nav = page.getByRole("navigation", { name: "Report views" });
    await expect(nav.getByRole("link")).toHaveText(["Summary", "Detailed", "Weekly"]);
    await expect(nav.getByRole("link", { name: "Summary" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const more = nav.getByRole("button", { name: /^More reports/ });
    await expect(more).toHaveText("More reports");
    await more.click();
    await expect(page.getByRole("menuitem")).toHaveText([
      "Profit",
      "Expenses",
      "Audit",
      "Attendance",
      "Assignments",
      "Exports",
      "Shared reports",
    ]);
    await page.getByRole("menuitem", { name: "Attendance" }).click();
    await expect(page).toHaveURL(/\/reports\/attendance\?preset=last-week/);
    await waitForApp(page);
    // The menu's button now names the report it is showing.
    await expect(nav.getByRole("button", { name: /^More reports/ })).toHaveText("Attendance");
    await expect(nav.getByRole("link", { name: "Summary" })).not.toHaveAttribute("aria-current");

    // On a phone the row still fits when the menu's button carries a long name.
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(`/w/${freshUser.slug}/reports/assignments`);
    await waitForApp(page);
    await expect(nav.getByRole("button", { name: /^More reports/ })).toHaveText("Assignments");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1280, height: 800 });

    await openMoreReport(page, "Exports");
    await expect(page).toHaveURL(/\/reports\/exports$/);
  });

  test("the Summary's total has billable and amount beside it; chart and table share one surface", async ({
    page,
    freshUser,
    trackerPage,
  }) => {
    await trackerPage();
    await createProject(page, "Web");
    await addManualEntry(page, { description: "Site work", start: "00:05", duration: "1" });
    await openReport(page, freshUser.slug, "summary");
    await setGroupBy(page, ["Project", "Description"]);

    const total = reportTotal(page);
    await expect(total).toHaveText("1:00:00");
    expect(await style(total, "font-size")).toBe("32px");
    const facts = page.getByTestId("report-facts");
    await expect(facts).toContainText("billable");
    await expect(facts).toContainText("1 entry");
    const totalBox = await box(total);
    const factsBox = await box(facts);
    expect(factsBox.x).toBeGreaterThan(totalBox.x + totalBox.width);
    expect(factsBox.y + factsBox.height).toBeLessThanOrEqual(totalBox.y + totalBox.height + 1);

    // One frame holds the chart and the table; neither has a border of its own.
    const surface = page.getByTestId("summary-surface");
    expect(await style(surface, "border-top-width")).toBe("1px");
    await expect(surface.getByTestId("summary-chart")).toBeVisible();
    const table = surface.getByRole("table");
    await expect(table).toBeVisible();
    expect(
      await surface.evaluate(
        (el) =>
          [...el.querySelectorAll("div")].filter((d) => {
            // The charts' own tooltips are theirs.
            if (d.closest(".recharts-wrapper")) return false;
            const s = getComputedStyle(d);
            return s.borderLeftWidth !== "0px" && s.borderRadius !== "0px";
          }).length,
      ),
    ).toBe(0);

    // A project row carries its colour; the rows under it are indented.
    const project = table.getByRole("row").filter({ hasText: "Web" }).first();
    await expect(project.locator("[data-project-dot]")).toHaveAttribute(
      "style",
      /background-color:\s*(rgb\(|#)/,
    );
    const child = table.locator('tr[data-level="1"]').first();
    await expect(child).toContainText("Site work");
    await expect(child.locator("[data-project-dot]")).toHaveCount(0);
    const childX = (await box(child.getByRole("link"))).x;
    expect(childX).toBeGreaterThan((await box(project.getByRole("link"))).x + 4);
    expect(childX).toBeGreaterThan((await box(project.locator("[data-project-dot]"))).x + 12);
  });

  test("Detailed and Weekly are dense tables with a pinned header and totals row", async ({
    page,
    freshUser,
    trackerPage,
  }) => {
    await trackerPage();
    await createProject(page, "Web");
    await addManualEntry(page, { description: "One", start: "00:05", duration: "1" });
    await addManualEntry(page, { description: "Two", start: "02:05", duration: "0.5" });

    for (const kind of ["detailed", "weekly"] as const) {
      await openReport(page, freshUser.slug, kind);
      const table = page.getByRole("main").getByRole("table");
      const row = table.locator("tbody tr").first();
      expect((await box(row)).height, `${kind} row`).toBeLessThanOrEqual(37);
      expect((await box(row)).height, `${kind} row`).toBeGreaterThanOrEqual(35);
      // Header and totals stay in view while the rows scroll.
      const head = table.locator("thead th").nth(1);
      expect(await style(head, "position"), `${kind} header`).toBe("sticky");
      expect(await style(head, "top")).toBe("0px");
      const totals = table.locator("tfoot tr");
      await expect(totals).toContainText("Total");
      await expect(totals).toContainText("1:30:00");
      const foot = totals.locator("td, th").first();
      expect(await style(foot, "position"), `${kind} totals`).toBe("sticky");
      expect(await style(foot, "bottom")).toBe("0px");
      // Pinned cells are solid, so nothing shows through them.
      for (const cell of [head, foot]) {
        expect(await style(cell, "background-color")).not.toMatch(/rgba\(.*, 0\)|transparent|\/ 0/);
      }
      // Figures line up: right-aligned, every digit one width.
      const figure = totals.locator("td", { hasText: "1:30:00" }).first();
      expect(await style(figure, "text-align")).toBe("right");
      expect(await style(figure, "font-variant-numeric")).toContain("tabular-nums");
    }
  });
});
