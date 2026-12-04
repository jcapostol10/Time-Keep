/**
 * The JavaScript one route loads, in bytes (uncompressed), on a production
 * server: `pnpm --filter @timekeep/web build && pnpm --filter @timekeep/web start`,
 * then `pnpm --filter @timekeep/web report:js-size [path]`.
 *
 * Next 16's build prints no per-route sizes, so this is how a UI change is
 * checked against the tracker's budget: run it before and after and compare
 * (docs/UI.md, "Final checks"). Local only: it signs in as the seeded demo owner.
 */
import { chromium } from "@playwright/test";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const ROUTE = process.argv[2] ?? "/w/demo/tracker";

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const signIn = await context.request.post(`${BASE}/api/auth/sign-in/email`, {
    data: { email: "owner@demo.test", password: "password123" },
    headers: { origin: new URL(BASE).origin },
  });
  if (!signIn.ok()) throw new Error(`sign-in returned ${signIn.status()}`);

  const page = await context.newPage();
  const sizes = new Map<string, number>();
  const pending: Promise<void>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() !== "script") return;
    pending.push(
      response
        .body()
        .then((body) => void sizes.set(response.url(), body.length))
        .catch(() => undefined),
    );
  });
  await page.goto(`${BASE}${ROUTE}`);
  await page.locator('[data-hydrated="true"]').first().waitFor({ timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await Promise.all(pending);
  await browser.close();

  const total = [...sizes.values()].reduce((sum, n) => sum + n, 0);
  console.info(`${ROUTE}: ${sizes.size} scripts, ${total} bytes (${(total / 1024).toFixed(1)} kB)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
