// The season leaders (T42) on the sample. Basketball 2011/12 has the lists the rules need: one
// kind with a short list, seven people in "all" (the first 5 show), every stat recorded in 8 of
// its 10 official games (the 80% a season page needs to rank a list, T32).
import { expect, type Page, test } from "@playwright/test";
import { paths } from "./sample";
import { onScreen, open } from "./sound";

const SEASON = paths.season("basketball", "2011-12");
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
    // Links that come into view are prefetched by Next (`_rsc`): that is not the cards asking.
    expect(requests.filter((url) => !url.includes("_rsc="))).toEqual([]);
  });

  test("a tie shares a place, and every row in place 1 is marked", async ({ page }) => {
    await open(page, SEASON);
    const places = (title: string) =>
      card(page, title).locator("ol > li > span:first-child").allTextContents();
    // Sample 2011/12: seven players with 8 appearances each (all in place 1); points 54, 45, 44, 36, 27.
    expect(await places("הופעות")).toEqual(["1", "1", "1", "1", "1"]);
    expect(await places("נקודות")).toEqual(["1", "2", "3", "4", "5"]);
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

  test("עוד opens the rest and פחות goes back, the focus staying on the button left", async ({
    page,
  }) => {
    await open(page, SEASON);
    const appearances = card(page, "הופעות");
    const rows = appearances.locator("ol > li");
    await expect(rows).toHaveCount(5);
    await appearances.getByRole("button", { name: /^עוד 2 שחקנים/ }).click();
    await expect(rows).toHaveCount(7);
    const less = appearances.getByRole("button", { name: /^פחות/ });
    await expect(less).toBeFocused();
    await expect(appearances.getByRole("button", { name: /^עוד/ })).toHaveCount(0);
    await less.click();
    await expect(rows).toHaveCount(5);
    await expect(appearances.getByRole("button", { name: /^עוד/ })).toBeFocused();
  });

  test("Back keeps the open tab and the rows opened", async ({ page }) => {
    await open(page, SEASON);
    await card(page, "הופעות").getByRole("button", { name: /^עוד/ }).click();
    await tab(page, "בינלאומי").click();
    await card(page, "הופעות").locator("a").first().click();
    await expect(page).toHaveURL(/\/players\//);
    await page.goBack();
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect(tab(page, "בינלאומי")).toHaveAttribute("aria-selected", "true");
    await tab(page, "כל הרשמיים").click();
    await expect(card(page, "הופעות").locator("ol > li")).toHaveCount(7);
  });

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
      const page_ = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
      expect(page_).toBe(true);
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
    await open(page, paths.season("football", "1947-48"));
    await expect(page.getByText("אין מספיק נתונים לדירוג")).toBeVisible();
  });

  test("with scripts off every panel shows, each under its kind's name", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(SEASON);
      const block = page.locator(BLOCK);
      await expect(block.getByRole("tablist")).toBeHidden();
      for (const name of ["כל הרשמיים", "ליגה", "בינלאומי"]) {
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
