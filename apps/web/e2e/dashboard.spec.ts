import { expect, test } from "./fixtures";
import { waitForApp } from "./helpers/app";
import { reportTotal } from "./helpers/reports";
import { addManualEntry, createProject, timer } from "./helpers/tracker";

/** The dashboard: a person's own week, and who on the team is tracking now. */

test.describe("dashboard", () => {
  test("the dashboard shows this week's total, top project and most tracked", async ({
    page,
    freshUser,
    trackerPage,
  }) => {
    await trackerPage();
    await createProject(page, "Web");
    await addManualEntry(page, { description: "Site work", start: "00:05", duration: "1" });
    await addManualEntry(page, { description: "Email", start: "02:05", duration: "0.5" });
    await page.goto(`/w/${freshUser.slug}/dashboard`);
    await waitForApp(page);
    await expect(page.getByTestId("dashboard-total")).toHaveText("1:30:00");
    await expect(page.getByTestId("dashboard-top-project")).toHaveText("mostly Web");
    const most = page.getByRole("list", { name: "Most tracked" });
    await expect(most.getByRole("listitem").first()).toContainText("Site work");
    await expect(most.getByRole("listitem").nth(1)).toContainText("Email");
  });

  test("the dashboard's summary is a total and one line of facts, with no boxes", async ({
    page,
    freshUser,
    trackerPage,
  }) => {
    await trackerPage();
    await createProject(page, "Web");
    await addManualEntry(page, { description: "Long", start: "00:05", duration: "1" });
    await addManualEntry(page, { description: "Short", start: "02:05", duration: "0.5" });
    // The dashboard is open to people the Reports page can be closed to: it asks
    // nothing of the reports' own routes.
    const asked: string[] = [];
    page.on("request", (request) => {
      // The reports' data routes; a prefetch of the Detailed page behind a link is not one.
      const { pathname } = new URL(request.url());
      if (/^\/api\/w\/[^/]+\/reports\//.test(pathname)) asked.push(pathname);
    });
    await page.goto(`/w/${freshUser.slug}/dashboard`);
    await waitForApp(page);
    const summary = page.getByRole("region", { name: "Summary" });
    const size = (testId: string) =>
      page.getByTestId(testId).evaluate((el) => getComputedStyle(el).fontSize);

    // The total leads at 48 in the display face; the facts are one 14px line.
    await expect(page.getByTestId("dashboard-total")).toHaveText("1:30:00");
    expect(await size("dashboard-total")).toBe("48px");
    await expect(page.getByTestId("dashboard-facts")).toHaveText(
      /^\d+:\d{2}:\d{2} billable · .+ · mostly Web$/,
    );
    expect(await size("dashboard-facts")).toBe("14px");
    expect(
      await page.getByTestId("dashboard-facts").evaluate((el) => (el as HTMLElement).offsetHeight),
    ).toBeLessThanOrEqual(22);

    // No box around the summary, no stat tiles; one border, around the chart area.
    expect(await summary.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
    expect(
      await summary.evaluate(
        (el) =>
          [...el.querySelectorAll("*")].filter((n) => getComputedStyle(n).borderTopWidth !== "0px")
            .length,
      ),
    ).toBe(0);
    await expect(page.getByRole("main").locator('[data-slot="card"]')).toHaveCount(0);
    const frame = page.getByTestId("dashboard-chart");
    expect(
      await frame.evaluate((el) => {
        const style = getComputedStyle(el);
        return [style.borderTopWidth, style.borderRadius];
      }),
    ).toEqual(["1px", "10px"]);

    // The chart labels today; its bars are the primary.
    await expect(frame.locator("svg text", { hasText: "Today" })).toHaveCount(1);

    // Most tracked sits in the same frame: a colour dot, the name, the time and a share bar.
    const most = frame.getByRole("list", { name: "Most tracked" });
    const first = most.getByRole("listitem").first();
    await expect(first).toContainText("Long");
    await expect(first).toContainText("1:00:00");
    // The project's own colour (an inline style), once the options have loaded.
    await expect(first.locator("[data-project-dot]")).toHaveAttribute(
      "style",
      /background-color:\s*(rgb\(|#)/,
    );
    const share = (item: typeof first) =>
      item.locator("[data-share]").evaluate((el) => (el as HTMLElement).style.width);
    expect(await share(first)).toBe("100%");
    expect(asked).toEqual([]);
    expect(await share(most.getByRole("listitem").nth(1))).toBe("50%");
  });

  test("a most tracked item opens the detailed report for it", async ({
    page,
    freshUser,
    trackerPage,
  }) => {
    await trackerPage();
    await createProject(page, "Web");
    await addManualEntry(page, { description: "Site work", start: "00:05", duration: "1" });
    await addManualEntry(page, { description: "Email", start: "02:05", duration: "0.5" });
    await page.goto(`/w/${freshUser.slug}/dashboard`);
    await waitForApp(page);
    const most = page.getByRole("list", { name: "Most tracked" });
    await most.getByRole("link", { name: /Site work/ }).click();
    await expect(page).toHaveURL(/\/reports\/detailed\?/);
    await expect(reportTotal(page)).toHaveText("1:00:00");
    await expect(page.getByRole("row", { name: "Entry Site work" })).toBeVisible();
    await expect(page.getByRole("row", { name: "Entry Email" })).toHaveCount(0);
  });

  test("the Team tab is a table of people: live, today and this week", async ({
    page,
    browser,
    freshUser,
    trackerPage,
  }) => {
    await trackerPage();
    await addManualEntry(page, { description: "Earlier", start: "00:05", duration: "1" });
    await page.clock.install();
    await page.goto(`/w/${freshUser.slug}/dashboard?tab=team`);
    await waitForApp(page);
    const table = page.getByRole("table", { name: "Team" });
    await expect(table.getByRole("columnheader")).toHaveText([
      "Person",
      "Now",
      "Today",
      "This week",
    ]);
    // People are rows, not an avatar grid; the range belongs to the Me tab.
    await expect(table.locator('img, [data-slot="avatar"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Range:/ })).toHaveCount(0);
    const me = table.getByRole("row", { name: /Fresh Tester/ });
    await expect(me.getByRole("cell").nth(2)).toHaveText("1:00:00");
    await expect(me.getByRole("cell").nth(3)).toHaveText("1:00:00");
    await expect(me.locator("[data-tracking]")).toHaveCount(0);
    await expect(me.getByRole("cell").nth(1)).toContainText("Earlier");

    // A timer started on another machine: a separate browser context with the same session,
    // so no cross-tab broadcast reaches this page; only the poll can.
    const otherContext = await browser.newContext({
      storageState: await page.context().storageState(),
      extraHTTPHeaders: test.info().project.use.extraHTTPHeaders,
    });
    const other = await otherContext.newPage();
    await other.goto(`/w/${freshUser.slug}/tracker`);
    await waitForApp(other);
    await timer(other).getByRole("combobox", { name: "Description" }).fill("Live work");
    await timer(other).getByRole("button", { name: "Start" }).click();
    await expect(timer(other).getByRole("button", { name: "Stop" })).toBeVisible();

    await page.clock.runFor(31_000);
    const live = me.locator("[data-tracking]");
    await expect(live).toContainText("Live work");
    await expect(live).toContainText("Tracking now");
    // The live colour is the dot's, never the text's.
    const colours = await live.evaluate((el) => {
      const dot = el.querySelector("[aria-hidden]")!;
      const probe = document.createElement("i");
      probe.style.color = "var(--live)";
      el.append(probe);
      const liveColour = getComputedStyle(probe).color;
      probe.remove();
      return {
        dot: getComputedStyle(dot).backgroundColor === liveColour,
        text: getComputedStyle(el).color === liveColour,
      };
    });
    expect(colours).toEqual({ dot: true, text: false });

    await timer(other).getByRole("button", { name: "Stop" }).click();
    await expect(timer(other).getByRole("button", { name: "Start" })).toBeVisible();
    await otherContext.close();
  });

  test("a member has no Team tab", async ({ page, demoUser }) => {
    await demoUser("member1");
    await page.goto("/w/demo/dashboard");
    await waitForApp(page);
    await expect(page.getByTestId("dashboard-total")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Team" })).toHaveCount(0);
  });
});
