import type { Locator } from "@playwright/test";

import { expect, test } from "./fixtures";
import { openSettings, saveSettings } from "./helpers/settings";

/**
 * The settings page's layout (docs/UI.md, "Settings"): two columns with a
 * section nav that follows the scroll, a select below 1024px. What the settings
 * do is in settings.spec.ts.
 */

const SECTIONS = [
  "General",
  "Rounding",
  "Who can see what",
  "Who can create",
  "Required fields",
  "Force timer",
  "Breaks",
  "Cost and profit",
  "Budgets",
  "Approval",
  "Lock entries",
  "Billable rate",
  "Targets",
];

const top = async (locator: Locator) => (await locator.boundingBox())?.y ?? Number.NaN;

test.describe("settings ui", { tag: "@nightly" }, () => {
  test("settings are two columns with a section nav that follows the scroll", async ({
    page,
    freshUser,
  }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await openSettings(page, freshUser.slug);
    const nav = page.getByRole("navigation", { name: "Settings sections" });
    await expect(nav.getByRole("link")).toHaveText([...SECTIONS, "Time off", "Invoicing"]);
    await expect(page.getByRole("combobox", { name: "Section", exact: true })).toBeHidden();

    // The nav is the left column; the sections are beside it, not under it.
    const general = page.getByRole("heading", { name: "General", exact: true });
    const navBox = await nav.boundingBox();
    const headingBox = await general.boundingBox();
    expect(navBox && headingBox && navBox.x + navBox.width <= headingBox.x).toBe(true);
    expect(Math.abs((navBox?.y ?? 0) - (headingBox?.y ?? 0))).toBeLessThanOrEqual(8);
    await expect(nav.getByRole("link", { name: "General" })).toHaveAttribute(
      "aria-current",
      "true",
    );

    // A link goes to its section, clear of the top bar, and becomes the current one.
    await nav.getByRole("link", { name: "Breaks", exact: true }).click();
    await expect(page).toHaveURL(/#breaks$/);
    const breaks = page.getByRole("heading", { name: "Breaks", exact: true });
    await expect(breaks).toBeInViewport();
    expect(await top(breaks)).toBeGreaterThanOrEqual(56);
    await expect(nav.getByRole("link", { name: "Breaks", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(nav.getByRole("link", { name: "General" })).not.toHaveAttribute("aria-current");
    // The nav stays in view while the page scrolls.
    await expect(nav).toBeInViewport();

    // A section too near the end to reach the top is still the one that was asked for,
    // and the keyboard continues from it, not from the nav.
    await nav.getByRole("link", { name: "Billable rate", exact: true }).click();
    await expect(nav.getByRole("link", { name: "Billable rate", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(page.getByRole("heading", { name: "Billable rate", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: /rate/i }).first()).toBeFocused();

    // Scrolling by hand moves the highlight too.
    await page.getByRole("heading", { name: "Approval", exact: true }).scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 200);
    await expect(nav.locator('[aria-current="true"]')).toHaveCount(1);
    await expect(nav.locator('[aria-current="true"]')).not.toHaveText("Breaks");
    await page.keyboard.press("End");
    await expect(nav.getByRole("link", { name: "Targets", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );

    // The other pages' settings are links out.
    await expect(nav.getByRole("link", { name: "Invoicing" })).toHaveAttribute(
      "href",
      /\/invoices\?tab=settings$/,
    );
    await expect(nav.getByRole("link", { name: "Time off" })).toHaveAttribute(
      "href",
      /\/time-off\?tab=policies$/,
    );

    // The sections still save as one form.
    await nav.getByRole("link", { name: "Breaks", exact: true }).click();
    await page.getByRole("switch", { name: "Allow breaks" }).click();
    await saveSettings(page);
  });

  test("below 1024px the section nav is a select at the top", async ({ page, freshUser }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await openSettings(page, freshUser.slug);
    await expect(page.getByRole("navigation", { name: "Settings sections" })).toBeHidden();
    const select = page.getByRole("combobox", { name: "Section", exact: true });
    await expect(select).toBeVisible();
    expect(await top(select)).toBeLessThan(
      await top(page.getByRole("heading", { name: "General", exact: true })),
    );
    await select.click();
    await expect(page.getByRole("option")).toHaveText(SECTIONS);
    await page.getByRole("option", { name: "Approval", exact: true }).click();
    const approval = page.getByRole("heading", { name: "Approval", exact: true });
    await expect(approval).toBeInViewport();
    // The select stays reachable and says where the page is.
    await expect(select).toBeInViewport();
    await expect(select).toHaveText("Approval");

    // At 375px nothing scrolls sideways.
    await page.setViewportSize({ width: 375, height: 800 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
});
