import { expect, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { DESKTOP, open, PHONE, ready, settled } from "./sound";

// The opponents portal on the sample (T58). Football has 8 clubs: יהוד החדשה (once הפועל יהוד, 7
// games), הפועל חדרה (4), מכבי חיפה and בית"ר ירושלים (2), four met once; שחטאר קראגאנדי is the only
// foreign one, and it and הפועל ירושלים are of the newest season. Basketball has 13, most of no country.
const names = (page: Page) => page.locator("#filter-results h3");
const found = (page: Page) => page.locator("#filter-results").getByRole("status").first();
const searchBox = (page: Page) => page.getByRole("searchbox", { name: "חיפוש יריבה" });
const panel = (page: Page) => page.locator("#filter-panel");
const option = (page: Page, name: RegExp) => panel(page).getByRole("link", { name });
const opener = (page: Page) => page.getByRole("button", { name: /^סינון/ });
const chips = (page: Page) => page.getByRole("list", { name: "הסינון שנבחר" });
const top = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => element.getBoundingClientRect().top);

test("the menu opens the portal, and a card of it the club", async ({ page }) => {
  await open(page, "/opponents");
  await expect(page.getByRole("heading", { level: 1, name: "יריבות" })).toBeVisible();
  await expect(page.locator("#site-nav [aria-current]")).toContainText("מכבי תל אביב");
  await expect(names(page)).toHaveCount(8);
  await expect(names(page).first()).toHaveText("יהוד החדשה");
  const card = page.locator("#filter-results li:has(h3)").first();
  await expect(card).toContainText("ישראל · 1976–1993");
  await expect(card).toContainText("4 ניצחונות · 2 תיקו · הפסד אחד");
  // the whole card is the link
  await card.click({ position: { x: 20, y: 60 } });
  await expect(page).toHaveURL(/\/football\/opponents\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("יהוד החדשה");
  // and the club's crumb leads back to its branch
  await ready(page);
  await page.locator("main").getByRole("link", { name: "יריבות", exact: true }).click();
  await expect(page).toHaveURL(/\/opponents$/);
});

test("filters add up, each says what it would leave, and a chip lets go of one", async ({
  page,
}) => {
  await open(page, "/opponents");
  await option(page, /^יריבות העונה/).click();
  await expect(found(page)).toHaveText("2 יריבות");
  await expect(option(page, /^ליגה/)).toHaveAttribute("aria-disabled", "true");
  await option(page, /^בינלאומי/).click();
  await expect(names(page)).toHaveText(["שחטאר קראגאנדי"]);
  await expect(page).toHaveURL(/\/opponents\?season=now&kind=international#results$/);
  await expect(chips(page).getByRole("link")).toHaveCount(3);
  // the focus is not lost with the chip
  await chips(page).getByRole("link", { name: "הסרת הסינון: יריבות העונה" }).click();
  await expect(page).toHaveURL(/\/opponents\?kind=international#results$/);
  await expect(found(page)).toBeFocused();
  await expect(option(page, /^בינלאומי/)).toHaveAttribute("aria-current", "true");
  await expect(option(page, /^יריבות העונה/)).not.toHaveAttribute("aria-current", "true");
  // pressed again, an option lets go of itself
  await option(page, /^בינלאומי/).click();
  await expect(names(page)).toHaveCount(8);
  await page.goBack();
  await expect(names(page)).toHaveText(["שחטאר קראגאנדי"]);
  await expect(option(page, /^בינלאומי/)).toHaveAttribute("aria-current", "true");
});

test("two quick choices both count", async ({ page }) => {
  await open(page, "/opponents");
  await searchBox(page).fill("הפועל");
  await option(page, /^ליגה/).click();
  await option(page, /^יותר ניצחונות/).click();
  await expect(page).toHaveURL(/q=[^&]+&kind=league&record=ahead#results$/);
  await expect(names(page)).toHaveText(["יהוד החדשה", "הפועל חדרה", "הפועל כפר סבא"]);
});

test("the search finds an old name, and the clear link empties the box", async ({ page }) => {
  await open(page, "/opponents");
  await searchBox(page).fill('הפו"על יהוד');
  await expect(names(page)).toHaveText(["יהוד החדשה"]);
  await searchBox(page).fill("אין כזה");
  await expect(found(page)).toHaveText("לא נמצאו יריבות");
  await expect(page.locator("#filter-results")).toContainText("הסירו חלק מהסינון");
  await panel(page).getByRole("link", { name: "ניקוי" }).click();
  await expect(names(page)).toHaveCount(8);
  await expect(searchBox(page)).toHaveValue("");
  await expect(page).toHaveURL(/\/opponents$/);
});

test("the lists and the order; a branch keeps the filters that leave something there", async ({
  page,
}) => {
  await open(page, "/opponents");
  await panel(page)
    .getByRole("combobox", { name: "מדינה" })
    .selectOption({ label: "כל חוץ לארץ (1)" });
  await expect(names(page)).toHaveText(["שחטאר קראגאנדי"]);
  await panel(page).getByRole("combobox", { name: "מדינה" }).selectOption("");
  await panel(page).getByRole("combobox", { name: "עשור" }).selectOption("2020");
  await page.getByRole("combobox", { name: "סדר" }).selectOption("last");
  await expect(names(page)).toHaveText(["הפועל ירושלים", "שחטאר קראגאנדי"]);
  await page.getByRole("navigation", { name: "ענף" }).getByRole("link", { name: "כדורסל" }).click();
  await expect(page).toHaveURL(/\?sport=basketball&decade=2020&sort=last#results$/);
  await expect(names(page).first()).toHaveText("אליצור קרית אתא");
  // most basketball clubs have no known country
  await expect(panel(page).getByRole("combobox", { name: "מדינה" })).toHaveCount(0);
});

test.describe("what stays on screen", () => {
  test("a desktop: the column, and a choice brings the list's start back under the header", async ({
    page,
  }) => {
    await page.setViewportSize({ width: DESKTOP.width, height: 520 });
    await open(page, "/opponents?sport=basketball");
    await names(page)
      .last()
      .evaluate((element) => element.scrollIntoView({ block: "center" }));
    await settled(page);
    expect(await top(page, "#filter-results")).toBeLessThan(0);
    await expect(searchBox(page)).toBeInViewport();
    // the wheel over the column moves the page as well
    const low = await page.evaluate(() => window.scrollY);
    await panel(page).hover();
    await page.mouse.wheel(0, -120);
    await settled(page);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(low);
    await option(page, /^יותר ניצחונות/).click();
    await expect(found(page)).toHaveText("11 יריבות");
    await settled(page);
    const header = await page
      .locator("header")
      .first()
      .evaluate((e) => e.getBoundingClientRect());
    await expect(found(page)).toBeInViewport({ ratio: 1 });
    expect(await top(page, "#filter-results")).toBeGreaterThanOrEqual(header.bottom - 1);
  });

  test("a phone: one row under the header, and the filters over the whole screen", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, "/opponents?sport=basketball");
    await expect(option(page, /^ליגה/)).toBeHidden();
    await names(page)
      .last()
      .evaluate((element) => element.scrollIntoView({ block: "center" }));
    await settled(page);
    await expect(searchBox(page)).toBeInViewport({ ratio: 1 });
    await opener(page).click();
    const box = await panel(page).boundingBox();
    expect([box?.x, box?.y, box?.width, box?.height]).toEqual([0, 0, PHONE.width, PHONE.height]);
    await option(page, /^ליגה/).click();
    await panel(page).getByRole("button", { name: "הצגת 5 יריבות" }).click();
    await expect(panel(page)).toBeHidden();
    await expect(names(page)).toHaveCount(5);
    await expect(opener(page)).toHaveText(/סינון\s*1/);
    await expect(found(page)).toBeInViewport({ ratio: 1 });
    // Escape closes it, and the focus is back on the button
    await opener(page).click();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await expect(opener(page)).toBeFocused();
  });
});

test("Back from a club returns to the reader's place in a filtered list", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await open(page, "/opponents?sport=basketball&kind=league#results");
  const last = names(page).last();
  await last.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await settled(page);
  const before = await page.evaluate(() => window.scrollY);
  await last.click();
  await expect(page).toHaveURL(/\/basketball\/opponents\/\d+$/);
  await page.goBack();
  await ready(page);
  await expect(names(page)).toHaveCount(5);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 5);
});

test("an unknown branch or filter opens the default, never a 404", async ({ page }) => {
  expect(await open(page, "/opponents?sport=handball&country=x&kind=x&decade=1800")).toBe(200);
  await expect(names(page)).toHaveCount(8);
  await expect(chips(page)).toHaveCount(0);
});

test("a club's page has the portal's address in its crumb", async ({ page }) => {
  await open(page, await SAMPLE.twoNameClub());
  await expect(page.locator('main a[href="/opponents"]')).toHaveText("יריבות");
});

test.describe("with scripts off", () => {
  test.use({ javaScriptEnabled: false });

  test("the options are links, and the lists and the search are sent by a button", async ({
    page,
  }) => {
    await page.goto("/opponents");
    await option(page, /^ליגה/).click();
    await expect(found(page)).toHaveText("6 יריבות");
    await searchBox(page).fill("מכבי");
    await panel(page).getByRole("combobox", { name: "עשור" }).selectOption("1990");
    await panel(page).getByRole("button", { name: "חיפוש" }).click();
    await expect(page).toHaveURL(/kind=league.*q=.*decade=1990/);
    await expect(names(page)).toHaveText(["מכבי חיפה"]);
  });

  test("a phone's filters open without them", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/opponents");
    await opener(page).click();
    await option(page, /^בינלאומי/).click();
    await expect(names(page)).toHaveText(["שחטאר קראגאנדי"]);
  });
});
