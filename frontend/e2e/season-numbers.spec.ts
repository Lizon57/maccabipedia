// The season numbers (T79) on the sample: football 1976/77 (three kinds, cards in too few games),
// 1947/48 (one kind, no card ever recorded), basketball 2011/12 (a kind with no box) and 1976/77
// (every stat left out, four kinds). tests/api/test_sample_app.py has the numbers by hand.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { axeViolations, open, PHONE, ready, sideways } from "./sound";

const SECTION = 'section[aria-labelledby="numbers-heading"]';
const tab = (page: Page, name: string) =>
  page.getByRole("tablist", { name: "מסגרות המספרים" }).getByRole("tab", { name });
const panel = (page: Page) => page.locator(`${SECTION} [role="tabpanel"]:not([hidden])`);
/** Waits until a chosen tab's panel has come to rest (it rises into place, T156): two places read one
 * after the other while it moves are pixels apart. */
const atRest = (page: Page) =>
  panel(page).evaluate(async (element) => {
    const moving = document.getAnimations().filter(({ effect }) => {
      const target = effect instanceof KeyframeEffect ? effect.target : null;
      const near = target?.contains(element) || element.contains(target);
      return near && effect?.getComputedTiming().endTime !== Infinity;
    });
    await Promise.allSettled(moving.map(({ finished }) => finished));
  });
/** How far a bar's mark is from the bar's middle (px). */
const markOffCentre = (split: Locator) =>
  split.evaluate((element) => {
    const centre = (of: Element) => {
      const { left, width } = of.getBoundingClientRect();
      return left + width / 2;
    };
    const mark = element.querySelector(":scope > span");
    return mark === null ? Number.NaN : Math.abs(centre(mark) - centre(element));
  });

test.describe("the season numbers", () => {
  test("stand under the collectibles and above the squad @smoke", async ({ page }) => {
    await open(page, SAMPLE.double);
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
    await open(page, SAMPLE.double);
    await expect(tab(page, "רשמיים")).toHaveAttribute("aria-selected", "true");
    await expect(panel(page)).toContainText("9 משחקים");
    // Cards are known in 3 of 9 games: a dash and the note
    await expect(panel(page)).toContainText("– אין מספיק נתונים: כרטיסים");
    await tab(page, "גביע").click();
    await expect(panel(page)).toContainText("משחק אחד");
    await expect(panel(page)).not.toContainText("אין מספיק נתונים");
  });

  test("Back keeps the tab that was open", async ({ page }) => {
    await open(page, SAMPLE.double);
    await tab(page, "גביע").click();
    const game = page.locator('a[href^="/football/games/"]').first();
    await game.evaluate((link) => (link as HTMLAnchorElement).click());
    await expect(page).toHaveURL(/\/football\/games\//);
    await page.goBack();
    await ready(page);
    await expect(tab(page, "גביע")).toHaveAttribute("aria-selected", "true");
  });

  test("a season with one kind has no tabs and says no card was recorded", async ({ page }) => {
    await open(page, SAMPLE.fewFacts);
    await expect(page.getByRole("tablist", { name: "מסגרות המספרים" })).toHaveCount(0);
    await expect(page.locator(SECTION)).toContainText("כרטיסים לא נרשמו העונה");
    await expect(page.locator(SECTION)).toContainText("4 משחקים");
  });

  test("a kind with no stats of its own has no box, only a note", async ({ page }) => {
    await open(page, SAMPLE.statsSeason);
    await expect(panel(page)).toContainText("* אסיסטים, ריבאונדים");
    await tab(page, "בינלאומי").click();
    await expect(panel(page)).toContainText("אין מספיק נתונים:");
    await expect(panel(page)).not.toContainText("– אין מספיק נתונים");
  });

  test("a season that left every stat out shows only the cards, with no sideways scroll at 360", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: PHONE.height });
    await open(page, SAMPLE.manyTables);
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
    await open(page, SAMPLE.double);
    await tab(page, "גביע").click();
    await atRest(page);
    const card = panel(page).locator("h3", { hasText: "מאזן" }).locator("xpath=../..");
    const box = panel(page).locator("ul", { hasText: "צהובים" });
    const goals = panel(page).getByText("שערים", { exact: true });
    const conceded = panel(page).getByText("ספיגות", { exact: true });
    const top = async (of: typeof box) => (await of.boundingBox())?.y ?? Number.NaN;
    expect(Math.abs((await top(goals)) - (await top(conceded)))).toBeLessThan(2);
    expect(Math.abs((await top(box)) - (await top(card)))).toBeLessThan(2);
    const split = panel(page)
      .locator("h3", { hasText: "יחס שערים" })
      .locator("xpath=following-sibling::div");
    expect(await markOffCentre(split)).toBeLessThan(1);
    await page.setViewportSize({ width: 768, height: 900 });
    expect(await top(box)).toBeGreaterThan((await top(card)) + 100);
  });

  test("basketball is one row on a desktop too, its box three numbers to a line", async ({
    page,
  }) => {
    await open(page, SAMPLE.statsSeason);
    const top = async (of: Locator) => (await of.boundingBox())?.y ?? Number.NaN;
    const card = panel(page).locator("h3", { hasText: "מאזן" }).locator("xpath=../..");
    const box = panel(page).locator("ul", { hasText: "ריבאונדים" });
    const rows = () =>
      box
        .locator("> li")
        .evaluateAll((all) => new Set(all.map((li) => li.getBoundingClientRect().top)).size);
    const cells = await box.locator("> li").count();
    expect(cells).toBeGreaterThan(3);
    expect(Math.abs((await top(box)) - (await top(card)))).toBeLessThan(2);
    expect(await rows()).toBe(Math.ceil(cells / 3));
    // The balance bar has football's mark, at half of the games.
    expect(await markOffCentre(card.locator("> div").nth(1))).toBeLessThan(1);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 768, height: 900 });
    expect(await top(box)).toBeGreaterThan((await top(card)) + 100);
    expect(await rows()).toBe(1);
  });

  test("volleyball's balance bar has the mark at its middle, football's has none", async ({
    page,
  }) => {
    const bar = () =>
      page
        .locator(`${SECTION} h3:visible`, { hasText: "מאזן" })
        .locator("xpath=../following-sibling::div[1]");
    await open(page, SAMPLE.unknownNumbers);
    expect(await markOffCentre(bar())).toBeLessThan(1);
    await open(page, SAMPLE.double);
    await expect(bar().locator("> span")).toHaveCount(0);
  });

  test("have no accessibility finding", async ({ page }) => {
    await open(page, SAMPLE.double);
    expect(await axeViolations(page)).toEqual([]);
  });
});
