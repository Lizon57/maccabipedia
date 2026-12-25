import { expect, type Locator, type Page, test } from "@playwright/test";
import { gamePath, paths, playerPath } from "./sample";
import { onScreen, open } from "./sound";

const SEASON = paths.season("football", "1976-77");
// The season also has the leaders, whose tabs carry the same words: these tests are the games'.
const games = (page: Page) => page.locator('section[aria-labelledby="games-heading"]');
const GAME = () => gamePath("football", 8254);

test.describe("tabs", () => {
  test("a click switches the panel @smoke", async ({ page }) => {
    await open(page, SEASON);
    const league = games(page).getByRole("tab", { name: "ליגה" });
    const cup = games(page).getByRole("tab", { name: "גביע" });
    await expect(league).toHaveAttribute("aria-selected", "true");
    await expect(games(page).getByRole("tabpanel", { name: "ליגה" })).toBeVisible();
    await expect(games(page).getByRole("tabpanel", { name: "גביע" })).toBeHidden();

    await cup.click();
    await expect(cup).toHaveAttribute("aria-selected", "true");
    await expect(league).toHaveAttribute("aria-selected", "false");
    await expect(games(page).getByRole("tabpanel", { name: "גביע" })).toBeVisible();
    await expect(games(page).getByRole("tabpanel", { name: "ליגה" })).toBeHidden();
  });

  test("a click switches a team on a phone", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, await GAME());
      const other = page.getByRole("tab", { name: "מכבי חיפה" });
      await other.click();
      await expect(page.getByRole("tabpanel", { name: "מכבי חיפה" })).toBeVisible();
      await expect(page.getByRole("tabpanel", { name: "מכבי תל אביב" })).toBeHidden();
    } finally {
      await close();
    }
  });

  test("a click switches a player's view", async ({ page }) => {
    await open(page, await playerPath("football", 8254, "חלוץ"));
    const byCompetition = page.getByRole("tab", { name: "לפי מסגרת" });
    await byCompetition.click();
    await expect(byCompetition).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel", { name: "לפי מסגרת" })).toBeVisible();
    await expect(page.getByRole("tabpanel", { name: "לפי עונה" })).toBeHidden();
  });

  test("with scripts off the list is hidden and every panel shows", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(SEASON);
      const panels = games(page).locator('[role="tabpanel"]');
      await expect(games(page).getByRole("tablist")).toBeHidden();
      await expect(panels).toHaveCount(2);
      for (const panel of await panels.all()) {
        await expect(panel).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });

  test("from 48rem only the wide layouts' lists hide", async ({ browser }) => {
    const lists = async (width: number) => {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, await GAME());
        const teams = await page.getByRole("tablist", { name: "בחירת קבוצה" }).isVisible();
        await page.goto(SEASON);
        const kinds = await games(page).getByRole("tablist").isVisible();
        return { teams, kinds };
      } finally {
        await close();
      }
    };
    // The game's two teams show side by side from 768 (no list); the season's kinds stay tabs.
    expect(await lists(767)).toEqual({ teams: true, kinds: true });
    expect(await lists(768)).toEqual({ teams: false, kinds: true });
    expect(await lists(1280)).toEqual({ teams: false, kinds: true });
  });

  /** Where a tab's icon and word are, to say how they sit. */
  async function layout(tab: Locator) {
    return await tab.evaluate((element) => {
      const icon = element.querySelector("svg")?.getBoundingClientRect();
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let word: DOMRect | undefined;
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if (node.textContent?.trim()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          word = range.getBoundingClientRect();
          break;
        }
      }
      if (icon === undefined || word === undefined) return null;
      return {
        above: icon.bottom <= word.top + 1,
        sideBySide:
          icon.top < word.bottom &&
          word.top < icon.bottom &&
          (icon.right <= word.left + 1 || word.right <= icon.left + 1),
      };
    });
  }

  test("bar tabs put the icon over the word on a phone, beside it from 48rem", async ({
    browser,
  }) => {
    const phone = await onScreen(browser, 390);
    try {
      await open(phone.page, SEASON);
      expect(await layout(games(phone.page).getByRole("tab", { name: "ליגה" }))).toEqual({
        above: true,
        sideBySide: false,
      });
    } finally {
      await phone.close();
    }
    const laptop = await onScreen(browser, 1024);
    try {
      await open(laptop.page, SEASON);
      expect(await layout(games(laptop.page).getByRole("tab", { name: "ליגה" }))).toEqual({
        above: false,
        sideBySide: true,
      });
    } finally {
      await laptop.close();
    }
  });
});
