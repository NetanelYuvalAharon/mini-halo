import { expect, test, type Page } from "@playwright/test";
import { URLS } from "./playwright.config";

// Plays the real sample video over the network, so a dead link fails here instead of in a demo.
// Needs a browser with MP4 support, which Playwright's own Chromium lacks.
test.use({ channel: process.platform === "win32" ? "msedge" : "chrome" });
test.setTimeout(90_000);

const time = (page: Page) => page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("halo.token", "p-lions-1"));
});

test("clicking a moment jumps the video there and plays it", async ({ page }) => {
  await page.goto(`${URLS.halo}/games/g-4`);
  const item = page.locator("[data-timeline-item]").nth(10);
  const [min, sec] = (await item.locator("span").first().innerText()).split(":").map(Number);
  const start = min * 60 + sec;
  expect(start).toBeGreaterThan(30);
  await item.click();
  // a second past the start: it got there and is really playing, not just sitting at the right time
  await expect.poll(() => time(page), { timeout: 60_000 }).toBeGreaterThan(start + 1);
  expect(await time(page)).toBeLessThan(start + 30);

  const paused = () => page.locator("video").evaluate((v: HTMLVideoElement) => v.paused);
  await page.keyboard.press("Space");
  await expect.poll(paused).toBe(true);
  await page.keyboard.press("Space");
  await expect.poll(paused).toBe(false);
});

test("the reel plays, moves on to the next clip by itself, and pauses", async ({ page }) => {
  await page.goto(`${URLS.halo}/my-moments`);
  const paused = () => page.locator("video").evaluate((v: HTMLVideoElement) => v.paused);
  await page.getByRole("button", { name: "Play reel" }).click();
  // the button says what it will do next, and keeps saying it across clips
  const pause = page.getByRole("button", { name: "Pause reel" });
  await expect(pause).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/^Clip 2 of/)).toBeVisible({ timeout: 75_000 });
  await expect(pause).toBeVisible();

  await pause.click();
  await expect.poll(paused).toBe(true);
  await expect(page.getByRole("button", { name: "Play reel" })).toBeVisible();

  // pausing with the video's own controls flips it back too
  await page.getByRole("button", { name: "Play reel" }).click();
  await expect(pause).toBeVisible({ timeout: 60_000 });
  await page.locator("video").evaluate((v: HTMLVideoElement) => v.pause());
  await expect(page.getByRole("button", { name: "Play reel" })).toBeVisible();
});
