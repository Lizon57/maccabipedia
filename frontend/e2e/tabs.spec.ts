import { expect, type Locator, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { onScreen, open } from "./sound";

const SEASON = SAMPLE.double;
// The season also has the leaders, whose tabs carry the same words: these tests are the games'.
const games = (page: Page) => page.locator('section[aria-labelledby="games-heading"]');
const GAME = SAMPLE.fullGame;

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
    await open(page, await SAMPLE.striker());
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

  test("every tab list is a framed strip on a phone and flat from 48rem", async ({ browser }) => {
    const lookOf = (tab: Locator) =>
      tab.evaluate((element) => {
        const list = element.parentElement as Element;
        return {
          frame: getComputedStyle(list).borderTopWidth,
          line: getComputedStyle(element).boxShadow !== "none",
        };
      });
    for (const [width, strip] of [
      [767, true],
      [768, false],
    ] as const) {
      const { page, close } = await onScreen(browser, width);
      try {
        const expected = { frame: strip ? "1px" : "0px", line: strip };
        await open(page, SEASON);
        const kinds = games(page).getByRole("tab", { name: "ליגה" });
        expect(await lookOf(kinds), `season games at ${width}`).toEqual(expected);
        await open(page, await SAMPLE.striker());
        const career = page.getByRole("tab", { name: "לפי עונה" });
        expect(await lookOf(career), `career at ${width}`).toEqual(expected);
        await open(page, "/players");
        const views = page.getByRole("navigation", { name: "תצוגות השחקנים" });
        const current = views.locator("[aria-current]");
        expect(await lookOf(current), `players at ${width}`).toEqual(expected);
      } finally {
        await close();
      }
    }
  });

  test("the open tab reached by an arrow key has a ring that shows on its grey", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 1024);
    try {
      await open(page, SEASON);
      await games(page).getByRole("tab", { name: "ליגה" }).focus();
      await page.keyboard.press("ArrowLeft");
      const cup = games(page).getByRole("tab", { name: "גביע" });
      await expect(cup).toBeFocused();
      const [ring, yellow] = await cup.evaluate((element) => {
        const probe = document.createElement("i");
        probe.style.color = "var(--color-bg-accent)";
        element.append(probe);
        const accent = getComputedStyle(probe).color;
        probe.remove();
        const { outlineStyle, outlineColor } = getComputedStyle(element);
        return [`${outlineStyle} ${outlineColor}`, accent];
      });
      expect(ring).toMatch(/^solid /);
      expect(ring).not.toContain(yellow);
    } finally {
      await close();
    }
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

  test("tabs put the icon over the word on a phone, beside it from 48rem", async ({ browser }) => {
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
