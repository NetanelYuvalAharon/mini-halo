import { expect, test, type Locator } from "@playwright/test";
import { URLS } from "./playwright.config";

// Below lg the video is pinned to the top of the screen. The controls that go with it must never
// end up hidden under it: not after the page scrolls, and not when the browser focuses them.
test.use({ viewport: { width: 375, height: 812 } });

/** What a click at the centre of `el` would hit: "ok", or the tag of what covers it. */
const hitAtCentre = (el: Locator) =>
  el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return top && node.contains(top) ? "ok" : `covered by <${top?.tagName.toLowerCase()}>`;
  });

test("My moments: the reel buttons stay clear of the video at any scroll position", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("halo.token", "p-hawks-1"));
  await page.goto(`${URLS.halo}/my-moments`);
  const playReel = page.getByRole("button", { name: "Play reel" });
  const next = page.getByRole("button", { name: "Next" });
  await expect(playReel).toBeVisible();
  for (const y of [0, 150, 900]) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    expect(await hitAtCentre(playReel), `Play reel at scroll ${y}`).toBe("ok");
    expect(await hitAtCentre(next), `Next at scroll ${y}`).toBe("ok");
  }
});

test("Game: a focused control is scrolled out from under the video", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("halo.token", "c-hawks"));
  await page.goto(`${URLS.halo}/games/g-1?m=m-15`);
  const note = page.getByPlaceholder("Add a note…");
  await expect(note).toBeVisible();
  // the page is scrolled so the note box sits under the video, then it gets focus (as Tab would)
  await page.evaluate(() => window.scrollTo(0, 700));
  await note.focus();
  expect(await hitAtCentre(note)).toBe("ok");

  // a moment further down the list, brought into view the way j / k do it
  const item = page.locator("[data-timeline-item]").nth(20);
  await page.evaluate(() => window.scrollTo(0, 0));
  await item.evaluate((el: HTMLElement) => { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "nearest" }); });
  expect(await hitAtCentre(item)).toBe("ok");
});
