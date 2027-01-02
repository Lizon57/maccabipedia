// The season leaders (T42) on the sample. Basketball 2011/12 has the lists the rules need: one
// kind with a short list, seven people in "all" (as many as a card shows), every stat recorded in 8 of
// its 10 official games (the 80% a season page needs to rank a list, T32). Football 2021/22 has 34
// players who appeared, for the box of a long open list (T97).
import { expect, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { axeViolations, frames, onScreen, open, PHONE, sideways, UNBUILT_ENTRIES } from "./sound";

const SEASON = SAMPLE.statsSeason;
const BLOCK = 'section[aria-labelledby="leaders-heading"]';
const tab = (page: Page, name: string) =>
  page.getByRole("tablist", { name: "מסגרות השיאנים" }).getByRole("tab", { name });

const card = (page: Page, title: string) =>
  page
    .locator(`${BLOCK} [role="tabpanel"]:not([hidden]) h3`, { hasText: title })
    .locator("..")
    .locator("..");

test.describe("the season leaders", () => {
  test("a tab changes every card, and asks for nothing @smoke", async ({ page }) => {
    await open(page, SEASON);
    const titles = page.locator(`${BLOCK} [role="tabpanel"]:not([hidden]) h3`);
    await expect(titles).toHaveCount(8);
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await tab(page, "בינלאומי").click();
    // The international games recorded appearances and points only: two cards and the note.
    await expect(titles).toHaveText(["הופעות", "נקודות"]);
    await expect(page.getByText("במסגרת הזו אין נתונים על אסיסטים, ריבאונדים")).toBeVisible();
    expect(requests).toEqual([]);
  });

  test("on a phone the last card stops at the page's gutter, not at the window's edge", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, SEASON);
    const panel = page.locator(`${BLOCK} [role="tabpanel"]:not([hidden])`);
    const bar = await page.locator(BLOCK).boundingBox();
    const card = panel.locator("li:has(h3)").last();
    await card.evaluate((element) => {
      let row = element.parentElement;
      while (row !== null && !/auto|scroll/.test(getComputedStyle(row).overflowX)) {
        row = row.parentElement;
      }
      row?.scrollTo({ left: -row.scrollWidth, behavior: "instant" });
    });
    // Within a pixel: the cards' width is a share of the row, so it may end between two pixels.
    await expect
      .poll(async () => Math.abs(((await card.boundingBox())?.x ?? 0) - (bar?.x ?? 0)))
      .toBeLessThan(1);
  });

  test("a tie shares a place, and every row in place 1 is marked", async ({ page }) => {
    await open(page, SEASON);
    const places = (title: string) =>
      card(page, title).locator("ol > li > span:first-child").allTextContents();
    // Sample 2011/12: seven players with 8 appearances each (all in place 1); points 54, 45, 44, 36, 27.
    expect(await places("הופעות")).toEqual(["1", "1", "1", "1", "1", "1", "1"]);
    expect((await places("נקודות")).slice(0, 5)).toEqual(["1", "2", "3", "4", "5"]);
    const background = (row: number, title: string) =>
      card(page, title)
        .locator("ol > li")
        .nth(row)
        .evaluate((element) => getComputedStyle(element).backgroundColor);
    const yellow = await background(0, "הופעות");
    expect(yellow).not.toBe("rgba(0, 0, 0, 0)");
    expect(await background(4, "הופעות")).toBe(yellow);
    expect(await background(1, "נקודות")).not.toBe(yellow);
    // A list recorded in 8 of the 10 games (the least a season ranks) says so.
    await expect(card(page, "אסיסטים")).toContainText("לפי 8 משחקים מתוך 10");
  });

  test("seven rows, and 'הצג הכל' is one way: the card keeps its height, the focus goes to the box", async ({
    page,
  }) => {
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, SAMPLE.newest);
      const appearances = card(page, "הופעות");
      const rows = appearances.locator("ol > li");
      await expect(rows).toHaveCount(7);
      const height = async () => (await appearances.boundingBox())?.height ?? 0;
      const closed = await height();
      // From the keyboard: the button goes away and the box takes the focus.
      await appearances.getByRole("button", { name: "הצג הכל, הופעות" }).press("Enter");
      await expect(rows).toHaveCount(34);
      expect(Math.abs((await height()) - closed), `at ${width}`).toBeLessThanOrEqual(1);
      await expect(appearances.getByRole("button")).toHaveCount(0);
      await expect(appearances.getByRole("region", { name: "הופעות" })).toBeFocused();
    }
    // Seven rows or fewer: nothing to open
    await open(page, SEASON);
    await expect(card(page, "הופעות").locator("ol > li")).toHaveCount(7);
    await expect(card(page, "הופעות").getByRole("button")).toHaveCount(0);
  });

  // An open card after Back: the box's own test, below.
  test("Back keeps the open tab", async ({ page }) => {
    await open(page, SEASON);
    await tab(page, "בינלאומי").click();
    await card(page, "הופעות").locator("a").first().click();
    await expect(page).toHaveURL(/\/players\//);
    await page.goBack();
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect(tab(page, "בינלאומי")).toHaveAttribute("aria-selected", "true");
  });

  test("a long open list scrolls in a named box, and asks for nothing", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/")) asked.push(request.url());
    });
    await open(page, SAMPLE.newest);
    const appearances = card(page, "הופעות");
    await appearances.getByRole("button", { name: /^הצג הכל/ }).click();
    await expect(appearances.locator("ol > li")).toHaveCount(34);
    const box = appearances.getByRole("region", { name: "הופעות" });
    const facts = await box.evaluate((element) => ({
      height: element.clientHeight,
      full: element.scrollHeight,
    }));
    expect(facts.full).toBeGreaterThan(facts.height);
    // The seven rows' room and the button's
    expect(facts.height).toBeLessThanOrEqual(8 * 45);
    // A fade with an arrow says that there is more below, takes no room and no press
    const more = box.locator(":scope > span");
    await expect(more).toHaveCSS("opacity", "1");
    await expect(more).toHaveCSS("pointer-events", "none");
    // The keyboard reaches the box and scrolls it; at the end the sign is gone
    await box.focus();
    await page.keyboard.press("End");
    await expect.poll(() => box.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expect(more).toHaveCSS("opacity", "0");
    expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
    // Back brings the place in the box back
    await box.evaluate((element) => element.scrollTo(0, 500));
    await frames(page); // the place is kept at the next frame
    await box.locator("a").nth(14).click();
    await expect(page).toHaveURL(/\/players\//);
    await page.goBack();
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect.poll(() => box.evaluate((element) => element.scrollTop)).toBeGreaterThan(400);
    expect(asked).toEqual([]);
  });

  for (const width of [360, 390, 1280]) {
    test(`an open card makes no sideways scroll at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, SAMPLE.newest);
      await card(page, "הופעות")
        .getByRole("button", { name: /^הצג הכל/ })
        .click();
      expect(await sideways(page)).toBe(0);
    });
  }

  test("a row is a tap target high", async ({ page }) => {
    await open(page, SEASON);
    const row = card(page, "הופעות").locator("ol > li").first();
    expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect((await row.locator("a").boundingBox())?.height).toBeGreaterThanOrEqual(44);
  });

  test("on a phone the cards scroll inside the block and the page does not", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      const region = page.getByRole("region", { name: /קלפי השיאנים/ }).first();
      const [scrolls, crosses] = await region.evaluate((element) => {
        const edge = element.getBoundingClientRect();
        const second = element.querySelector(":scope > ul")?.children[1]?.getBoundingClientRect();
        // The second card starts inside the region and runs past its far edge: it is cut.
        return [
          element.scrollWidth > element.clientWidth,
          second !== undefined && second.left < edge.left && second.right > edge.left,
        ];
      });
      expect(scrolls).toBe(true);
      expect(crosses).toBe(true);
      expect(await sideways(page)).toBe(0);
    } finally {
      await close();
    }
  });

  test("from 48rem the cards stand in columns, two from 768 to 960 and four above", async ({
    browser,
  }) => {
    const columns = async (width: number) => {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, SEASON);
        return await page
          .locator(`${BLOCK} [role="tabpanel"]:not([hidden]) ul`)
          .first()
          .evaluate((list) => getComputedStyle(list).gridTemplateColumns.split(" ").length);
      } finally {
        await close();
      }
    };
    expect(await columns(1280)).toBe(4);
    expect(await columns(900)).toBe(2);
    expect(await columns(768)).toBe(2); // a portrait tablet: the block is 44rem wide
  });

  test("a list recorded in too few games is not ranked, and says so", async ({ page }) => {
    // Sample football 1947/48: goals are known in 2 of 4 games, under 80%.
    await open(page, SAMPLE.fewFacts);
    await expect(page.getByText("אין מספיק נתונים לדירוג")).toBeVisible();
  });

  test("with scripts off every panel shows, each under its kind's name", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(SEASON);
      const block = page.locator(BLOCK);
      await expect(block.getByRole("tablist")).toBeHidden();
      await expect(block.getByRole("button", { name: /^הצג/ })).toHaveCount(0);
      for (const name of ["רשמיים", "ליגה", "בינלאומי"]) {
        await expect(block.locator("p").getByText(name, { exact: true })).toBeVisible();
      }
      for (const panel of await block.locator('[role="tabpanel"]').all()) {
        await expect(panel).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });
});

// The players portal's leaders have filters over the block (T197); the season's and the opponent's
// have none.
test("the players' filters keep the open tab, and everyone is asked for with them", async ({
  page,
}) => {
  await open(page, "/players?tab=leaders");
  const league = page.getByRole("tab", { name: "ליגה" });
  await league.click();
  await page.getByRole("button", { name: "עמדה: הכול" }).click();
  await page.getByRole("dialog", { name: "עמדה" }).getByRole("link", { name: "ללא עמדה" }).click();
  await expect(page).toHaveURL(/tab=leaders&position=none/);
  await expect(league).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "רשמיים" }).click();
  const card = page.getByRole("tabpanel").locator("h3", { hasText: "הופעות" }).locator("../..");
  await expect(card).toContainText("35 שחקנים");
  await expect(card.locator("ol > li")).toHaveCount(7);
  await card.getByRole("button", { name: /הצג הכל/ }).click();
  await expect(card.locator("ol > li")).toHaveCount(35);
  await page.getByRole("link", { name: "ניקוי", exact: true }).first().click();
  await expect(page).toHaveURL("/players?tab=leaders");
  await expect(card).toContainText("37 שחקנים");
});
