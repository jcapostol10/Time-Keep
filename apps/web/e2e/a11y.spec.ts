import AxeBuilder from "@axe-core/playwright";

import { expect, test } from "./fixtures";
import { waitForApp } from "./helpers/app";

/**
 * Accessibility checks on the screens of the visual set (docs/UI.md, "Final
 * checks"): axe finds nothing serious or critical in either theme, and the
 * keyboard reaches everything on the four working screens, with focus always
 * visible and never trapped. Read-only, as the demo owner.
 */

const SCREENS = [
  "tracker",
  "timesheet",
  "calendar",
  "dashboard",
  "dashboard?tab=team",
  "reports/summary",
  "reports/detailed",
  "projects",
  "team",
  "clients",
  "expenses",
  "settings",
  "approvals",
  "invoices",
];

test.describe("accessibility", { tag: "@nightly" }, () => {
  for (const scheme of ["light", "dark"] as const) {
    test(`axe finds nothing serious or critical, ${scheme}`, async ({ page, demoUser }) => {
      test.setTimeout(240_000);
      await page.emulateMedia({ colorScheme: scheme });
      const found: Record<string, string[]> = {};
      const check = async (name: string) => {
        const results = await new AxeBuilder({ page })
          // The dev server's own badge is not part of the app.
          .exclude("nextjs-portal")
          .analyze();
        const bad = results.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        );
        if (bad.length > 0) {
          // The rule, how often, and the first few elements as written.
          found[name] = bad.map(
            (v) =>
              `${v.id} (${v.nodes.length}): ${[...new Set(v.nodes.map((n) => n.html.slice(0, 160)))]
                .slice(0, 3)
                .join(" | ")}`,
          );
        }
      };

      await page.goto("/sign-in");
      await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
      await check("sign-in");

      await demoUser("owner");
      for (const screen of SCREENS) {
        await page.goto(`/w/demo/${screen}`);
        await waitForApp(page);
        await page.waitForLoadState("networkidle");
        await check(screen);
      }
      expect(found).toEqual({});
    });
  }

  test("the keyboard reaches everything on tracker, timesheet, reports and settings", async ({
    page,
    demoUser,
  }) => {
    test.setTimeout(240_000);
    await demoUser("owner");
    await page.setViewportSize({ width: 1440, height: 900 });
    const problems: Record<string, string[]> = {};

    for (const screen of ["tracker", "timesheet", "reports/summary", "settings"]) {
      await page.goto(`/w/demo/${screen}`);
      await waitForApp(page);
      await page.waitForLoadState("networkidle");

      // What a Tab should reach: every enabled control that is in the tab order and on screen.
      const expected = await page.evaluate(() => {
        const controls = [
          ...document.querySelectorAll<HTMLElement>(
            'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
          ),
        ].filter((el) => {
          if (el.tabIndex < 0 || el.closest("nextjs-portal")) return false;
          // A radio group hands its tab stop to the radio inside it.
          if (el.getAttribute("role") === "radiogroup") return false;
          if ((el as HTMLButtonElement).disabled || el.closest("fieldset:disabled")) return false;
          if (el instanceof HTMLInputElement && el.type === "hidden") return false;
          // A radio group is one stop: the keyboard moves inside it with the arrows.
          if (el instanceof HTMLInputElement && el.type === "radio" && !el.checked) {
            const group = document.querySelectorAll(`input[type="radio"][name="${el.name}"]`);
            if ([...group].some((r) => (r as HTMLInputElement).checked) || group[0] !== el) {
              return false;
            }
          }
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden";
        });
        controls.forEach((el, i) => el.setAttribute("data-kb", String(i)));
        return controls.length;
      });

      const reached = new Set<string>();
      const unseen: string[] = [];
      let first: string | null = null;
      let looped = false;
      await page.locator("body").click({ position: { x: 1, y: 1 } });
      // The tracker loads more rows as focus moves down, so the count grows: a generous limit.
      for (let i = 0; i < Math.max(expected * 2 + 40, 1500); i++) {
        await page.keyboard.press("Tab");
        const at = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          // The dev server's badge is not part of the app.
          if (el.tagName.toLowerCase() === "nextjs-portal") return "skip" as const;
          const style = getComputedStyle(el);
          return {
            id: el.getAttribute("data-kb"),
            label: `${el.tagName.toLowerCase()} "${(
              el.getAttribute("aria-label") ??
              el.textContent ??
              ""
            )
              .trim()
              .slice(0, 40)}"`,
            // The one focus rule: a 2px outline; a native radio or checkbox draws its own ring.
            visible:
              (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2) ||
              style.boxShadow !== "none",
          };
        });
        // Past the last control the browser's own chrome takes focus: one full turn.
        if (at === null) {
          if (reached.size > 0) {
            looped = true;
            break;
          }
          continue;
        }
        if (at === "skip") continue;
        if (at.id !== null) {
          if (first === null) first = at.id;
          else if (at.id === first) {
            looped = true;
            break;
          }
          reached.add(at.id);
        }
        if (!at.visible) unseen.push(at.label);
      }

      const missed = await page.evaluate(
        (ids) =>
          [...document.querySelectorAll<HTMLElement>("[data-kb]")]
            .filter((el) => !ids.includes(el.getAttribute("data-kb") ?? ""))
            // A control that left the page while tabbing (a hover-only row action) is not missed.
            .filter((el) => el.isConnected && el.getBoundingClientRect().width > 0)
            .map(
              (el) =>
                `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}"`,
            ),
        [...reached],
      );
      const issues = [
        ...(looped ? [] : ["focus never came back round: a trap"]),
        ...missed.slice(0, 5).map((m) => `not reached: ${m}`),
        ...[...new Set(unseen)].slice(0, 5).map((u) => `no visible focus: ${u}`),
      ];
      if (issues.length > 0) problems[screen] = issues;
    }
    expect(problems).toEqual({});
  });
});
