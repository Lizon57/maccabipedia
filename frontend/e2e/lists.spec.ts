// Long lists come in pieces (T118). The sample's longest list has 34 rows, so the titled players'
// request is answered here with 250 made players: one on the stage and 249 in the box.
import { expect, type Page, test } from "@playwright/test";
import { paths } from "../src/lib/routes";
import { SAMPLE } from "./sample";
import { frames, open, ready } from "./sound";

const LIST = "**/api/sports/football/players/titles/all";
const PLAYERS = 250;
const PIECE = 50;
/** The row whose link goes to a real player, so that Back has a page to come from. */
const REAL = 90;

/** The titled block of the football cabinet, its list made long; `asked` counts its requests. */
async function longList(page: Page) {
  const asked: string[] = [];
  await page.route(LIST, async (route) => {
    asked.push(route.request().url());
    const response = await route.fetch();
    const answer = await response.json();
    const [first] = answer.players;
    const players = Array.from({ length: PLAYERS }, (_, at) => ({
      ...first,
      id: at === REAL ? first.id : 900_000 + at,
      name: `שחקן ${at + 1}`,
    }));
    await route.fulfill({ response, json: { ...answer, count: PLAYERS, players } });
  });
  await open(page, paths.cabinet("football"));
  const block = page.getByRole("region", { name: "שיאני התארים" }).first();
  return {
    asked,
    block,
    rows: block.locator("ol > li"),
    box: block.getByRole("region", { name: "שיאני התארים" }),
    button: block.getByRole("button", { name: "הצג הכל, שיאני התארים" }),
  };
}

test.describe("a long list is drawn in pieces", () => {
  test("the first piece, more by the wheel, the last by the keyboard @smoke", async ({ page }) => {
    const { asked, rows, box, button } = await longList(page);
    await button.click();
    await expect(rows).toHaveCount(PIECE);
    await expect(rows.last()).toHaveAttribute("aria-setsize", String(PLAYERS - 1));
    await expect(rows.last()).toHaveAttribute("aria-posinset", String(PIECE));
    await box.hover();
    await page.mouse.wheel(0, 1500);
    await expect(rows).toHaveCount(2 * PIECE);
    await box.focus();
    await expect
      .poll(async () => {
        await page.keyboard.press("End");
        return rows.count();
      })
      .toBe(PLAYERS - 1);
    await page.keyboard.press("End");
    await expect(rows.last()).toContainText(`שחקן ${PLAYERS}`);
    await expect(rows.last()).toBeInViewport();
    await expect(box.locator(":scope > span")).toHaveCSS("opacity", "0");
    expect(asked).toHaveLength(1);
  });

  test("Back restores a place deep in the list, with no request", async ({ page }) => {
    const { asked, rows, box, button } = await longList(page);
    await button.click();
    await expect(rows).toHaveCount(PIECE);
    for (const count of [2 * PIECE, 3 * PIECE]) {
      await box.evaluate((element) => element.scrollTo(0, element.scrollHeight));
      await expect(rows).toHaveCount(count);
    }
    // The real player's row, the leader being the first of all.
    const row = rows.nth(REAL - 1);
    await row.scrollIntoViewIfNeeded();
    await frames(page); // the place is kept at the next frame
    await expect(rows).toHaveCount(3 * PIECE); // far enough from the end to draw no more
    const place = await box.evaluate((element) => element.scrollTop);
    expect(place).toBeGreaterThan(2000);
    await row.getByRole("link").click();
    await expect(page).toHaveURL(/\/players\/\d+$/);
    await page.goBack();
    await ready(page);
    await expect(rows).toHaveCount(3 * PIECE);
    await expect.poll(() => box.evaluate((element) => element.scrollTop)).toBe(place);
    expect(asked).toHaveLength(1);
  });

  test("Back keeps a place reached after printing", async ({ page }) => {
    const { asked, rows, box, button } = await longList(page);
    await button.click();
    await expect(rows).toHaveCount(PIECE);
    await page.pdf({ format: "A4" });
    await expect(rows).toHaveCount(PLAYERS - 1);
    const row = rows.nth(REAL - 1);
    await row.scrollIntoViewIfNeeded();
    await frames(page); // the place is kept at the next frame
    const place = await box.evaluate((element) => element.scrollTop);
    expect(place).toBeGreaterThan(2000);
    await row.getByRole("link").click();
    await expect(page).toHaveURL(/\/players\/\d+$/);
    await page.goBack();
    await ready(page);
    await expect(rows).toHaveCount(PLAYERS - 1);
    await expect.poll(() => box.evaluate((element) => element.scrollTop)).toBe(place);
    expect(asked).toHaveLength(1);
  });

  for (const how of ["a printed PDF", "the print media"] as const) {
    test(`${how} has every row`, async ({ page }) => {
      const { rows, button } = await longList(page);
      await button.click();
      await expect(rows).toHaveCount(PIECE);
      if (how === "a printed PDF") {
        const pdf = (await page.pdf({ format: "A4" })).toString("latin1");
        // Each made player's link is an address in the file; the leader is one of them.
        expect(new Set(pdf.match(/\/players\/9\d{5}/g)).size).toBe(PLAYERS - 1);
      } else {
        await page.emulateMedia({ media: "print" });
      }
      await expect(rows).toHaveCount(PLAYERS - 1);
    });
  }

  for (const width of [320, 390, 768, 1280]) {
    test(`the block keeps its height while the list comes, fails and opens at ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const { block, rows, box, button } = await longList(page);
      let fail = () => {};
      const held = new Promise<void>((resolve) => {
        fail = resolve;
      });
      let broken = true;
      await page.route(LIST, async (route) => {
        if (!broken) return route.fallback();
        await held;
        await route.fulfill({ status: 500, body: "boom" });
      });
      const height = async () => (await block.boundingBox())?.height ?? 0;
      const closed = await height();
      const same = async (state: string) =>
        expect(Math.abs((await height()) - closed), state).toBeLessThanOrEqual(1);
      await button.click();
      await expect(block.getByRole("status")).not.toHaveText("");
      await expect(box).toBeFocused();
      await same("loading");
      fail();
      const retry = block.getByRole("button", { name: "נסו שוב" });
      await expect(retry).toBeVisible();
      await same("failed");
      broken = false;
      await retry.click();
      await expect(rows).toHaveCount(PIECE);
      await expect(box).toBeFocused();
      await expect(block.getByRole("button", { name: /^(הצג|נסו)/ })).toHaveCount(0);
      await same("open");
    });
  }
});

// A phone held sideways (T161): a box higher than the screen would hold the page until its end.
test("on a low screen an opened list fits under the header, and is in view", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page, await SAMPLE.longGamesClub());
  const box = page.locator('section[aria-label="כל המשחקים"]');
  const button = page.getByRole("button", { name: /^הצג הכל, כל המשחקים/ });
  await button.scrollIntoViewIfNeeded();
  const closed = (await box.boundingBox())?.height ?? 0;
  expect(closed).toBeGreaterThan(390);
  await button.click();
  await expect(box.locator("tbody tr")).toHaveCount(12);
  await expect(box).toBeFocused();
  const place = await box.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    const root = getComputedStyle(document.documentElement);
    return { top, bottom, clear: Number.parseFloat(root.scrollPaddingBlockStart) };
  });
  expect(place.top).toBeGreaterThanOrEqual(place.clear - 1);
  expect(place.bottom).toBeLessThanOrEqual(390);
  // It scrolls inside, as at every height.
  expect(await box.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
});
