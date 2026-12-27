import { expect, type Page, test } from "@playwright/test";
import { playerPath } from "./sample";
import { open } from "./sound";

// The sample's players (`backend/tests/sample.py`, `sample_albums.py`, `sample_songs.py`): `חלוץ` has
// two songs (the first has no still: the clef), 12 stickers and 30 photos; `שוער` has only
// 3 stickers (a single album tile); basketball `שחקן 2` has no song and no album number.
const STRIKER_GAME = 8254;
const STRIPE = "#album-heading";

/** The boxes of the section's tiles, in reading order. */
async function tiles(page: Page) {
  const list = page.locator(STRIPE).locator("xpath=ancestor::section[1]").locator("ul > li");
  const boxes = [];
  for (const item of await list.all()) {
    const box = await item.boundingBox();
    if (box === null) throw new Error("a tile has no box");
    boxes.push(box);
  }
  return boxes;
}

const noScroll = (page: Page) =>
  page.locator("html").evaluate((root) => root.scrollWidth <= root.clientWidth);

test.describe("the song and album tiles", () => {
  test("the title says what the row holds, and the song tile opens the song page", async ({
    page,
  }) => {
    await open(page, await playerPath("football", STRIKER_GAME, "חלוץ"));
    await expect(page.locator(STRIPE)).toHaveText("מהיציע והאלבום");
    const link = page.getByRole("link", { name: /שיר השחקן · 1 מתוך 2/ });
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(/\/songs\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`song, stickers and photos in order, no overlap and no sideways scroll at ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, await playerPath("football", STRIKER_GAME, "חלוץ"));
      const [song, stickers, photos] = await tiles(page);
      if (song === undefined || stickers === undefined || photos === undefined) {
        throw new Error("three tiles are expected");
      }
      if (width < 768) {
        // The song on a row of its own, the two numbers side by side under it.
        expect(song.width).toBeGreaterThan(stickers.width * 1.5);
        expect(stickers.y).toBeGreaterThanOrEqual(song.y + song.height - 1);
        expect(Math.abs(stickers.y - photos.y)).toBeLessThan(2);
      } else {
        // One row, the song the widest (RTL: the song at the start, the right).
        expect(Math.abs(song.y - stickers.y)).toBeLessThan(2);
        expect(song.width).toBeGreaterThan(stickers.width * 1.5);
        expect(song.x).toBeGreaterThan(stickers.x);
      }
      expect(stickers.x).toBeGreaterThan(photos.x); // RTL: stickers first, on the right
      expect(Math.abs(stickers.height - photos.height)).toBeLessThan(2);
      expect(await noScroll(page)).toBe(true);
    });
  }

  test("a player with one album tile has one tile, titled from the album", async ({ page }) => {
    await open(page, await playerPath("football", STRIKER_GAME, "שוער"));
    await expect(page.locator(STRIPE)).toHaveText("מהאלבום");
    expect(await tiles(page)).toHaveLength(1);
    await expect(page.getByRole("link", { name: /שיר השחקן/ })).toHaveCount(0);
  });

  test("a lone tile is as wide as one of two from 768, and the whole row on a phone", async ({
    page,
  }) => {
    for (const [width, share] of [
      [390, 1],
      [1280, 0.5],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, await playerPath("football", STRIKER_GAME, "שוער"));
      const [tile] = await tiles(page);
      const row = await page
        .locator(STRIPE)
        .locator("xpath=ancestor::section[1]//ul")
        .boundingBox();
      if (tile === undefined || row === null) throw new Error("no tile or row");
      expect(Math.abs(tile.width - (row.width - 12) * share)).toBeLessThan(row.width * 0.05 + 8);
    }
  });

  test("a player with nothing has no section", async ({ page }) => {
    await open(page, await playerPath("basketball", 52229, "שחקן 2"));
    await expect(page.locator(STRIPE)).toHaveCount(0);
  });
});
