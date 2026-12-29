import { expect, test } from "@playwright/test";
import { frames, open, screenOptions } from "./sound";

// The photos of the five portals' banner (T125), on a sharp phone; reduced motion, so the banner
// starts stopped and only a press moves it.
test.use({
  ...screenOptions(390),
  deviceScaleFactor: 3,
  reducedMotion: "reduce",
});

for (const address of ["/opponents", "/players", "/seasons", "/songs", "/titles", "/venues"]) {
  test(`${address}: the first photo is the 1080, and only the first two are fetched before a move`, async ({
    page,
  }) => {
    const asked = new Set<string>();
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      // The players, seasons, opponents and venues portals' are squad photos (T141); an 800 is a card of the album (T09).
      if (/\/(banner|squads)\//.test(pathname) && !pathname.includes("/w800/")) asked.add(pathname);
    });
    await open(page, address);
    await page.waitForLoadState("load");
    const first = page.locator("section[aria-roledescription] [role=group] img").first();
    await expect
      .poll(() => first.evaluate((image: HTMLImageElement) => image.currentSrc))
      .toMatch(/\/w1080\//);
    // It arrived: the run's server of the pictures is up (`global-setup.mjs`).
    await expect
      .poll(() => first.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await expect.poll(() => asked.size).toBe(2);
    await frames(page);
    expect(asked.size).toBe(2);
    // The banner is one component: a move is followed on one portal.
    if (address !== "/players") return;
    await page.getByRole("button", { name: "הבאנר הבא" }).click();
    await expect.poll(() => asked.size).toBe(3);
  });
}
