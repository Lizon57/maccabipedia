import { expect, type Page, test } from "@playwright/test";
import { playerPath, SAMPLE } from "./sample";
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

test.describe("the song and album tiles", () => {
  test("the title says what the row holds, and the song tile opens the song page", async ({
    page,
  }) => {
    await open(page, await SAMPLE.striker());
    await expect(page.locator(STRIPE)).toHaveText("מהיציע והאלבום");
    const link = page.getByRole("link", { name: /שיר השחקן · 1 מתוך 2/ });
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(/\/songs\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`song, stickers and photos in order, no overlap at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, await SAMPLE.striker());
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
    await open(page, await SAMPLE.barePlayer());
    await expect(page.locator(STRIPE)).toHaveCount(0);
  });
});

test.describe("the high points", () => {
  const section = (page: Page) => page.locator("section[aria-labelledby='moments-heading']");

  test("stand between the album and the career, and a stop opens its game", async ({ page }) => {
    await open(page, await SAMPLE.striker());
    const ids = await page
      .locator("section[aria-labelledby]")
      .evaluateAll((found) => found.map((each) => each.getAttribute("aria-labelledby")));
    const at = ids.indexOf("moments-heading");
    expect(ids.indexOf("album-heading")).toBeLessThan(at);
    expect(ids.indexOf("career-heading")).toBeGreaterThan(at);
    await section(page).getByRole("link").first().click();
    await expect(page).toHaveURL(/\/football\/games\/\d+$/);
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`the stops stand on a line without overlap at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, await SAMPLE.striker());
      const boxes = [];
      for (const stop of await section(page).getByRole("listitem").all()) {
        const box = await stop.boundingBox();
        if (box === null) throw new Error("a stop has no box");
        boxes.push(box);
      }
      expect(boxes.length).toBeGreaterThan(1);
      for (const [i, box] of boxes.entries()) {
        const next = boxes[i + 1];
        if (next === undefined) break;
        if (width < 768) expect(next.y).toBeGreaterThanOrEqual(box.y + box.height);
        else expect(next.x + next.width).toBeLessThanOrEqual(box.x); // RTL: from the right
      }
      // the line runs to the next stop, never past the last
      const lines = await section(page)
        .getByRole("listitem")
        .evaluateAll((items) => items.map((item) => getComputedStyle(item, "::after").content));
      expect(lines.map((content) => content !== "none")).toEqual(
        boxes.map((_, i) => i < boxes.length - 1),
      );
    });
  }
});

test.describe("the career", () => {
  const view = (page: Page) => page.getByRole("tabpanel");

  test("a period folds its seasons, so the periods stand one under the other", async ({ page }) => {
    // `שחקן 1` left after 1976/77 and came back in 2025/26: two periods
    await open(page, await playerPath("basketball", 52229, "שחקן 1"));
    const seasons = view(page).locator('a[href*="/seasons/"]').filter({ visible: true });
    const all = await seasons.count();
    expect(all).toBeGreaterThan(1);
    const periods = page.getByRole("button", { name: /^פירוט לפי עונה: תקופה/ });
    await expect(periods).toHaveCount(2);
    await periods.first().click();
    await expect(periods.first()).toHaveAttribute("aria-expanded", "false");
    const left = await seasons.count();
    expect(left).toBeLessThan(all);
    expect(left).toBeGreaterThan(0); // the other period keeps its own
    await periods.nth(1).click();
    await expect(seasons).toHaveCount(0);

    // a note whose season is folded away opens its period
    const note = page.locator("section[aria-labelledby='notes-heading'] a[href^='#note-ref-']");
    await note.first().click();
    await expect(periods.first()).toHaveAttribute("aria-expanded", "true");
    await expect(seasons).not.toHaveCount(0);
  });

  test("a kind of competition starts closed and opens its competitions", async ({ page }) => {
    await open(page, await SAMPLE.striker());
    await page.getByRole("tab", { name: "לפי מסגרת" }).click();
    const rows = view(page).locator("tbody tr").filter({ visible: true });
    const openers = view(page).getByRole("button", { name: /^פירוט המפעלים/ });
    await expect(rows).toHaveCount(await openers.count());
    await openers.first().click();
    await expect(openers.first()).toHaveAttribute("aria-expanded", "true");
    expect(await rows.count()).toBeGreaterThan(await openers.count());
  });

  for (const width of [390, 1280]) {
    test(`no name runs into the numbers, and seven rows fill the opponents' box at ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, await SAMPLE.striker());
      for (const tab of ["לפי עונה", "לפי מסגרת", "לפי יריבה"]) {
        await page.getByRole("tab", { name: tab }).click();
        const over = await view(page)
          .locator("tbody th")
          .evaluateAll(
            (cells) => cells.filter((cell) => cell.scrollWidth > cell.clientWidth).length,
          );
        expect(over, tab).toBe(0);
      }
      const row = await view(page).locator("tbody tr").first().boundingBox();
      const most = await view(page)
        .getByRole("region", { name: "לפי יריבה" })
        .evaluate((box) => Number.parseFloat(getComputedStyle(box).maxBlockSize));
      const head = await view(page).locator("thead").boundingBox();
      const fits = (most - (head?.height ?? 0)) / (row?.height ?? 1);
      expect(fits).toBeGreaterThan(6.8);
      expect(fits).toBeLessThan(7.3);
    });
  }
});
