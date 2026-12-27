// The season numbers (T79) on the sample: football 1976/77 (three kinds, cards in too few games),
// 1947/48 (one kind, no card ever recorded), basketball 2011/12 (a kind with no box) and 1976/77
// (every stat left out, four kinds). tests/api/test_sample_app.py has the numbers by hand.
import { expect, type Page, test } from "@playwright/test";
import { axeViolations, open, ready } from "./sound";

const SECTION = 'section[aria-labelledby="numbers-heading"]';
const tab = (page: Page, name: string) =>
  page.getByRole("tablist", { name: "מסגרות המספרים" }).getByRole("tab", { name });
const panel = (page: Page) => page.locator(`${SECTION} [role="tabpanel"]:not([hidden])`);
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("the season numbers", () => {
  test("stand under the collectibles and above the squad @smoke", async ({ page }) => {
    await open(page, "/football/seasons/1976-77");
    const ids = await page.evaluate(() =>
      [...document.querySelectorAll("main section[aria-labelledby]")].map((s) =>
        s.getAttribute("aria-labelledby"),
      ),
    );
    const at = (id: string) => ids.indexOf(id);
    expect(at("numbers-heading")).toBeGreaterThan(at("collect-heading"));
    expect(at("numbers-heading")).toBeLessThan(at("squad-heading"));
    await expect(page.locator(`${SECTION} h2`)).toHaveText("מספרים עונתיים");
  });

  test("tabs change the cards, the cup shows its cards, the league has too few", async ({
    page,
  }) => {
    await open(page, "/football/seasons/1976-77");
    await expect(tab(page, "כל הרשמיים")).toHaveAttribute("aria-selected", "true");
    await expect(panel(page)).toContainText("9 משחקים");
    // Cards are known in 3 of 9 games: a dash and the note
    await expect(panel(page)).toContainText("– אין מספיק נתונים: כרטיסים");
    await tab(page, "גביע").click();
    await expect(panel(page)).toContainText("משחק אחד");
    await expect(panel(page)).not.toContainText("אין מספיק נתונים");
  });

  test("Back keeps the tab that was open", async ({ page }) => {
    await open(page, "/football/seasons/1976-77");
    await tab(page, "גביע").click();
    const game = page.locator('a[href^="/football/games/"]').first();
    await game.evaluate((link) => (link as HTMLAnchorElement).click());
    await expect(page).toHaveURL(/\/football\/games\//);
    await page.goBack();
    await ready(page);
    await expect(tab(page, "גביע")).toHaveAttribute("aria-selected", "true");
  });

  test("a season with one kind has no tabs and says no card was recorded", async ({ page }) => {
    await open(page, "/football/seasons/1947-48");
    await expect(page.getByRole("tablist", { name: "מסגרות המספרים" })).toHaveCount(0);
    await expect(page.locator(SECTION)).toContainText("כרטיסים לא נרשמו העונה");
    await expect(page.locator(SECTION)).toContainText("4 משחקים");
  });

  test("a kind with no stats of its own has no box, only a note", async ({ page }) => {
    await open(page, "/basketball/seasons/2011-12");
    await expect(panel(page)).toContainText("* אסיסטים, ריבאונדים");
    await tab(page, "בינלאומי").click();
    await expect(panel(page)).toContainText("אין מספיק נתונים:");
    await expect(panel(page)).not.toContainText("– אין מספיק נתונים");
  });

  test("a season that left every stat out shows only the cards, with no sideways scroll at 360", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, "/basketball/seasons/1976-77");
    await expect(
      page.getByRole("tablist", { name: "מסגרות המספרים" }).getByRole("tab"),
    ).toHaveCount(4);
    await expect(panel(page).locator("h3")).toHaveText(["מאזן", "יחס נקודות"]);
    await expect(panel(page)).not.toContainText("נרשמו");
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    for (const name of ["ליגה", "גביע", "בינלאומי"]) {
      await tab(page, name).click();
      expect(await sideways(page)).toBeLessThanOrEqual(0);
    }
  });

  test("football is one row on a desktop, its ratio one bar with a mark in the middle", async ({
    page,
  }) => {
    await open(page, "/football/seasons/1976-77");
    await tab(page, "גביע").click();
    const card = panel(page).locator("h3", { hasText: "מאזן" }).locator("xpath=../..");
    const box = panel(page).locator("ul", { hasText: "צהובים" });
    const goals = panel(page).getByText("שערים", { exact: true });
    const conceded = panel(page).getByText("ספיגות", { exact: true });
    const top = async (of: typeof box) => (await of.boundingBox())?.y ?? Number.NaN;
    expect(Math.abs((await top(goals)) - (await top(conceded)))).toBeLessThan(2);
    expect(Math.abs((await top(box)) - (await top(card)))).toBeLessThan(2);
    const offCentre = await panel(page)
      .locator("h3", { hasText: "יחס שערים" })
      .locator("xpath=following-sibling::div")
      .evaluate((split) => {
        const centre = (of: Element) => {
          const { left, width } = of.getBoundingClientRect();
          return left + width / 2;
        };
        const mark = split.lastElementChild;
        return mark === null ? Number.NaN : Math.abs(centre(mark) - centre(split));
      });
    expect(offCentre).toBeLessThan(1);
    await page.setViewportSize({ width: 768, height: 900 });
    expect(await top(box)).toBeGreaterThan((await top(card)) + 100);
  });

  test("have no accessibility finding", async ({ page }) => {
    await open(page, "/football/seasons/1976-77");
    expect(await axeViolations(page)).toEqual([]);
  });
});
