import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { waitForApp } from "./helpers/app";

/**
 * The lists (projects, clients, tags, team, invoices, expenses) look like one
 * product (docs/UI.md, "Lists"): one table style, filters in one row, and a
 * status as a word with a dot. Read-only, as the demo owner.
 */

const style = (locator: Locator, property: string) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

/** A colour token as the browser computes it. */
const token = (page: Page, name: string) =>
  page.evaluate((n) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${n})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);

const LISTS = ["projects", "clients", "tags", "team", "invoices", "expenses"] as const;

test.describe("lists ui", { tag: "@nightly" }, () => {
  test("the lists share one table style", async ({ page, demoUser }) => {
    await demoUser("owner");
    await page.setViewportSize({ width: 1440, height: 900 });
    const seen: Record<string, unknown> = {};
    for (const list of LISTS) {
      await page.goto(`/w/demo/${list}`);
      await waitForApp(page);
      const table = page.getByRole("main").getByRole("table").first();
      await expect(table, list).toBeVisible();
      const head = table.locator("thead th").first();
      const row = table.locator("tbody tr").first();
      const cell = row.locator("td").first();
      const frame = table.locator("xpath=ancestor::*[@data-table-frame][1]");
      await expect(frame, `${list} frame`).toHaveCount(1);
      seen[list] = {
        headSize: await style(head, "font-size"),
        headWeight: await style(head, "font-weight"),
        headColour: (await style(head, "color")) === (await token(page, "--muted-foreground")),
        headHeight: await style(head, "height"),
        cellPadding: await style(cell, "padding-left"),
        frame: [
          await style(frame, "border-top-width"),
          await style(frame, "border-top-left-radius"),
          (await style(frame, "background-color")) === (await token(page, "--card")),
        ],
      };
      // A row is at least 40px, whatever it holds.
      const box = await row.boundingBox();
      expect(box?.height ?? 0, `${list} row`).toBeGreaterThanOrEqual(40);
    }
    const one = {
      headSize: "12px",
      headWeight: "500",
      headColour: true,
      headHeight: "40px",
      cellPadding: "12px",
      frame: ["1px", "10px", true],
    };
    expect(seen).toEqual(Object.fromEntries(LISTS.map((list) => [list, one])));
  });

  test("a status is a word with a small dot; badges are for roles only", async ({
    page,
    demoUser,
  }) => {
    await demoUser("owner");
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const list of LISTS) {
      await page.goto(`/w/demo/${list}${list === "team" ? "" : "?status=all"}`);
      await waitForApp(page);
      const main = page.getByRole("main");
      await expect(main.getByRole("table").first(), list).toBeVisible();
      const badges = await main.locator('[data-slot="badge"]').allTextContents();
      if (list === "team") {
        expect(badges.length).toBeGreaterThan(0);
        expect(badges.every((b) => ["Owner", "Admin", "Manager", "Member"].includes(b))).toBe(true);
      } else {
        expect(badges, `${list} badges`).toEqual([]);
      }
    }

    // Team: everyone seeded is active, said in words beside a 6px dot in the primary.
    await page.goto("/w/demo/team");
    await waitForApp(page);
    // The Status column's (a phone shows the same under the name instead).
    const active = page
      .getByRole("row", { name: /Olivia Owner/ })
      .getByRole("cell")
      .locator('> [data-status="on"]');
    await expect(active).toHaveText("Active");
    const dot = active.locator("[data-status-dot]");
    expect(await style(dot, "width")).toBe("6px");
    expect(await style(dot, "background-color")).toBe(await token(page, "--primary"));
    // The word is text, not a pill: no fill, no border.
    expect(await style(active, "background-color")).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(await style(active, "border-top-width")).toBe("0px");

    // What is not in effect is muted, word and all; what is in effect is ink.
    const muted = await token(page, "--muted-foreground");
    expect(await style(active, "color")).not.toBe(muted);
    await page.goto("/w/demo/invoices");
    await waitForApp(page);
    const off = page.getByRole("main").locator('[data-status="off"]').first();
    await expect(off).toBeVisible();
    expect(await style(off, "color")).toBe(muted);
  });

  test("a list's filters sit in one row that wraps", async ({ page, demoUser }) => {
    await demoUser("owner");
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const list of ["projects", "clients", "team", "expenses"] as const) {
      await page.goto(`/w/demo/${list}`);
      await waitForApp(page);
      const bar = page.getByRole("main").locator("[data-list-filters]");
      await expect(bar, list).toHaveCount(1);
      expect(await style(bar, "flex-wrap"), list).toBe("wrap");
      const tops = await bar.evaluate((el) =>
        [...el.children].map((child) => {
          const rect = child.getBoundingClientRect();
          return Math.round(rect.top + rect.height / 2);
        }),
      );
      expect(tops.length, list).toBeGreaterThan(1);
      expect(Math.max(...tops) - Math.min(...tops), `${list} on one line`).toBeLessThanOrEqual(2);
    }
    // On a phone the same bar wraps and the page does not scroll sideways.
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/w/demo/projects");
    await waitForApp(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
});
