import { expect, test, type Page } from "@playwright/test";
import { URLS } from "./playwright.config";

/**
 * The core promise: config saved in Admin reaches an open Halo tab live (SSE → invalidate → refetch),
 * with no reload. Two separate browser contexts = two separate users, like two people on two laptops.
 */
test("Admin config change lands in an open Halo tab without a reload", async ({ browser }) => {
  // --- Halo: a Hawks player watching a game
  const halo = await (await browser.newContext()).newPage();
  await halo.goto(URLS.halo);
  await halo.getByRole("button", { name: /Noa Hawks/ }).click();
  await expect(halo.getByText("Tel Aviv Hawks").first()).toBeVisible();
  await halo.goto(`${URLS.halo}/games/g-1`);

  const reboundRows = halo.getByRole("listitem").filter({ hasText: "Rebound" });
  const typeFilter = halo.getByLabel("Filter by type");
  const statsLink = halo.getByRole("link", { name: "My stats" });

  await expect(reboundRows.first()).toBeVisible();
  await expect(typeFilter.locator("option", { hasText: "Rebound" })).toHaveCount(1);
  await expect(statsLink).toBeVisible();
  await expect(halo.getByText("Live", { exact: true })).toBeVisible(); // SSE connected before we change anything

  // A full page load would wipe this; it must survive the update.
  await halo.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));

  // --- Admin: hide rebounds from Hawks players and turn off their stats page
  const admin = await (await browser.newContext()).newPage();
  await admin.goto(URLS.admin);
  await admin.getByRole("button", { name: /Ada Admin/ }).click();
  await admin.getByRole("link", { name: "Halo config" }).click();
  await admin.getByLabel("Scope").selectOption({ label: "Team: Tel Aviv Hawks" });
  await admin.getByLabel(/Inherit from global/).uncheck();
  await admin.getByLabel("Rebound", { exact: true }).uncheck();
  await admin.getByLabel("Player stats page").selectOption("off");
  await admin.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByText(/Saved\./)).toBeVisible();

  // --- Halo updates by itself
  await expect(reboundRows).toHaveCount(0);
  await expect(typeFilter.locator("option", { hasText: "Rebound" })).toHaveCount(0);
  await expect(statsLink).toHaveCount(0);
  await expect(halo.getByRole("listitem").filter({ hasText: "Made shot" }).first()).toBeVisible(); // still has moments
  expect(await halo.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);

  // --- And the change is scoped: a Waves player still sees rebounds
  const waves: Page = await (await browser.newContext()).newPage();
  await waves.goto(URLS.halo);
  await waves.getByRole("button", { name: /Omer Waves/ }).click();
  await waves.goto(`${URLS.halo}/games/g-1`);
  await expect(waves.getByRole("listitem").filter({ hasText: "Rebound" }).first()).toBeVisible();
});
