import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { URLS } from "./playwright.config";

// WCAG 2.x A/AA rules, plus axe's best practices (headings, landmarks).
// Signed in as the Lions: their yellow is the hardest of the seeded team colours to get readable.
const SIZES = { desktop: { width: 1280, height: 800 }, phone: { width: 375, height: 812 } };

async function signIn(page: Page, app: "halo" | "admin", userId: string) {
  const key = app === "halo" ? "halo.token" : "halo-admin.token";
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, userId]);
}

async function check(page: Page, url: string, ready: string) {
  await page.goto(url);
  await expect(page.getByText(ready).filter({ visible: true }).first()).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  const found = violations.map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes[0].target.join(" ")}`);
  expect.soft(found, `axe violations on ${url}`).toEqual([]);
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test.describe(size, () => {
    test.use({ viewport });

    test("Halo sign-in", async ({ page }) => {
      await check(page, URLS.halo, "Amit Lions");
    });

    test("Halo as a player", async ({ page }) => {
      await signIn(page, "halo", "p-lions-1");
      await check(page, `${URLS.halo}/games`, "Haifa Waves");
      await check(page, `${URLS.halo}/games/g-4`, "Amit Lions");
      await check(page, `${URLS.halo}/my-moments`, "Play reel");
      await check(page, `${URLS.halo}/stats`, "Total");
    });

    test("Halo as a coach", async ({ page }) => {
      await signIn(page, "halo", "c-lions");
      await check(page, `${URLS.halo}/roster`, "Amit Lions");
      await page.goto(`${URLS.halo}/games/g-4`);
      await page.getByRole("listitem").filter({ hasText: "Made shot" }).first().click();
      await check(page, page.url(), "Coach notes");
      await check(page, `${URLS.halo}/stats`, "Total");
    });

    test("Admin", async ({ page }) => {
      await check(page, URLS.admin, "Ada Admin");
      await signIn(page, "admin", "u-admin");
      await check(page, `${URLS.admin}/games`, "Haifa Waves");
      await check(page, `${URLS.admin}/games/g-4`, "Add moment");
      await check(page, `${URLS.admin}/teams`, "Amit Lions");
      await check(page, `${URLS.admin}/config`, "Features");
      await check(page, `${URLS.admin}/audit`, "Audit trail");
    });
  });
}

test.describe("keyboard only", () => {
  test("open a game, step through moments, turn shortcuts off", async ({ page }) => {
    await signIn(page, "halo", "c-lions");
    await page.goto(`${URLS.halo}/games`);
    await expect(page.getByRole("link", { name: /Haifa Waves/ }).first()).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab"); // first stop after the skip is the first game, not the menu
    await expect(page.getByRole("link", { name: /^(vs|@) / }).first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/games\/g-/);
    await expect(page).toHaveTitle(/^Game · /);
    await expect(page.locator("main")).toBeFocused(); // screen readers land on the new page

    const items = page.locator("[data-timeline-item]");
    await expect(items.first()).toBeVisible();
    await page.keyboard.press("j");
    await expect(items.nth(0)).toBeFocused();
    await expect(items.nth(0)).toHaveAttribute("aria-current", "true");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space"); // a focused moment that isn't current: space presses it
    await expect(items.nth(1)).toHaveAttribute("aria-current", "true");

    await page.getByRole("button", { name: "Turn shortcuts off" }).press("Enter");
    await items.nth(1).focus();
    await page.keyboard.press("j");
    await expect(items.nth(1)).toHaveAttribute("aria-current", "true"); // j did nothing
  });

  test("Admin: a game opens from its link", async ({ page }) => {
    await signIn(page, "admin", "u-admin");
    await page.goto(`${URLS.admin}/games`);
    await page.getByRole("link", { name: /, Haifa Waves vs / }).first().press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: /Haifa Waves/ })).toBeVisible();
  });
});
