import { expect, test } from "@playwright/test";
import { frames, open, screenOptions } from "./sound";

// The photos of the portals' banner (T125), on a sharp phone; reduced motion, so the banner
// starts stopped and only a press moves it.
test.use({
  ...screenOptions(390),
  deviceScaleFactor: 3,
  reducedMotion: "reduce",
});

for (const address of [
  "/games",
  "/opponents",
  "/players",
  "/seasons",
  "/songs",
  "/titles",
  "/venues",
]) {
  test(`${address}: the first photo is the 1080, and only the first two are fetched before a move`, async ({
    page,
  }) => {
    const asked = new Set<string>();
    page.on("request", (request) => asked.add(request.url()));
    const photos = page.locator("section[aria-roledescription] [role=group] img");
    /** How many addresses of the banner's photos were asked for, in any folder and at any width: one
     * photo at two widths is two. Those of the page's other pictures (an album's card) are not its. */
    const fetched = async () => {
      const { banner, others } = await page.evaluate(() => {
        const all = [...document.images];
        const own = all.filter((image) => image.closest("section[aria-roledescription]"));
        const full = (address: string) => new URL(address, location.href).href;
        return {
          banner: own.flatMap((image) => [
            full(image.src),
            ...image.srcset
              .split(/,\s+/)
              .filter(Boolean)
              .map((one) => full(one.split(" ")[0] ?? "")),
          ]),
          others: all.filter((image) => !own.includes(image)).map((image) => image.currentSrc),
        };
      });
      return [...new Set(banner)].filter((one) => asked.has(one) && !others.includes(one)).length;
    };
    await open(page, address);
    await page.waitForLoadState("load");
    const first = photos.first();
    await expect
      .poll(() => first.evaluate((image: HTMLImageElement) => image.currentSrc))
      .toMatch(/\/w1080\//);
    // It arrived: the run's server of the pictures is up (`global-setup.mjs`).
    await expect
      .poll(() => first.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await expect.poll(fetched).toBe(2);
    await frames(page);
    expect(await fetched()).toBe(2);
    // The banner is one component: a move is followed on one portal.
    if (address !== "/players") return;
    await page.getByRole("button", { name: "הבאנר הבא" }).click();
    await expect.poll(fetched).toBe(3);
  });
}
