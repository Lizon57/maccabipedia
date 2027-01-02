import { expect, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { open, ready } from "./sound";

// The seasons portal on the sample (T09): football 1976/77 (the double), 1993/94 and 2021/22,
// basketball 1976/77 and 2025/26, volleyball 2022/23.
const tiles = (page: Page) => page.locator("section[aria-labelledby='all-seasons'] li:has(h3)");
const cards = (page: Page) => page.locator("section[aria-labelledby='all-seasons'] h3");
const decades = (page: Page) => page.getByRole("navigation", { name: "עשור" });
const branches = (page: Page) => page.getByRole("navigation", { name: "ענף" });
const current = (page: Page) => decades(page).locator("[aria-current='page']");

test("the menu opens the portal, and a card of it the season", async ({ page }) => {
  await open(page, "/seasons");
  await expect(page.getByRole("heading", { level: 1, name: "עונות" })).toBeVisible();
  await expect(page.locator("#site-nav [aria-current]")).toContainText("מכבי תל אביב");
  await expect(cards(page)).toHaveText(["עונת 2021/22"]);
  // the whole card is the link, its picture too
  await tiles(page)
    .first()
    .click({
      position: { x: 20, y: 20 },
    });
  await expect(page).toHaveURL(new RegExp(`${SAMPLE.newest}$`));
});

test("a decade and a branch are links that keep the reader's place, and Back returns", async ({
  page,
}) => {
  await open(page, "/seasons");
  await expect(decades(page).getByRole("link")).toContainText(["2020", "1990", "1970"]);
  await decades(page).getByRole("link", { name: "1970" }).click();
  await expect(page).toHaveURL(/\/seasons\?decade=1970$/);
  await expect(cards(page)).toHaveText(["עונת 1976/77"]);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const card = tiles(page).first();
  await expect(card).toContainText("זכתה: אליפות המדינה, גביע המדינה");
  await expect(card).toContainText("אלופת המדינה");

  // the decade goes along to another branch
  await branches(page).getByRole("link", { name: "כדורסל" }).click();
  await expect(page).toHaveURL(/\/seasons\?sport=basketball&decade=1970$/);
  await expect(branches(page).locator("[aria-current='page']")).toHaveText("כדורסל");
  await expect(current(page)).toContainText("1970");
  await page.goBack();
  await expect(branches(page).locator("[aria-current='page']")).toHaveText("כדורגל");
  await expect(cards(page)).toHaveText(["עונת 1976/77"]);
});

test("a title shows its seasons of every decade, and a decade narrows them", async ({ page }) => {
  await open(page, "/seasons");
  const titles = page.getByRole("navigation", { name: "סינון לפי תואר" });
  await titles.getByRole("link", { name: /^עם תואר/ }).click();
  await expect(current(page)).toContainText("כל השנים");
  await expect(cards(page).filter({ hasText: "1976/77" })).toHaveCount(1);
  const all = await cards(page).count();
  expect(all).toBeGreaterThan(1);
  await expect(titles.locator("[aria-current='page'] b")).toHaveText(String(all));
  await decades(page).getByRole("link", { name: "1970" }).click();
  await expect(cards(page)).toHaveText(["עונת 1976/77"]);
  await titles.getByRole("link", { name: /^כל העונות/ }).click();
  await expect(page).toHaveURL(/\/seasons\?decade=1970$/);
});

test("the seasons of a double, then of no title, the oldest first (T200)", async ({ page }) => {
  await open(page, "/seasons");
  const titles = page.getByRole("navigation", { name: "סינון לפי תואר" });
  // 1966/67's cup stands alone on its page, so 1976/77 is the one double
  await titles.getByRole("link", { name: /^דאבל ומעלה/ }).click();
  await expect(cards(page)).toHaveText(["עונת 1976/77"]);
  await titles.getByRole("link", { name: /^בלי תואר/ }).click();
  await expect(page).toHaveURL(/title=none/);
  await expect(cards(page).filter({ hasText: "1976/77" })).toHaveCount(0);
  const newest = await cards(page).allTextContents();
  expect(newest.length).toBeGreaterThan(1);
  await page.getByRole("button", { name: "סדר: מהחדש לישן" }).click();
  await page.getByRole("dialog", { name: "סדר" }).getByRole("link", { name: "מהישן לחדש" }).click();
  await expect(page).toHaveURL(/\/seasons\?title=none&sort=old/);
  await expect(cards(page)).toHaveText(newest.toReversed());
});

test("a card's photo comes as the reader nears it, or prints", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 300 });
  const photo = tiles(page).locator("img");
  for (const come of [
    () => tiles(page).first().scrollIntoViewIfNeeded(),
    () => page.emulateMedia({ media: "print" }),
  ]) {
    await open(page, "/seasons");
    await page.waitForLoadState("load");
    await expect(photo).toHaveCount(0);
    await come();
    await expect(photo).toHaveCount(1);
  }
});

test("the banner starts with the open branch", async ({ page }) => {
  await open(page, "/seasons?sport=basketball");
  const slide = page.locator("[aria-roledescription='שקופית']:not([inert])");
  await expect(slide).toContainText("כדורסל 2025/26");
  await branches(page).getByRole("link", { name: "כדורעף" }).click();
  await expect(slide).toContainText("כדורעף 2022/23");
});

test("a season page's crumb opens its branch and decade", async ({ page }) => {
  await open(page, SAMPLE.older);
  await page.getByRole("link", { name: "כל העונות" }).click();
  await expect(page).toHaveURL(/\/seasons\?decade=1990$/);
  await ready(page);
  await expect(cards(page)).toHaveText(["עונת 1993/94"]);
  await expect(tiles(page)).toContainText("מקום 2 בליגה");
});

test("an unknown branch or decade opens the default, never a 404", async ({ page }) => {
  expect(await open(page, "/seasons?sport=handball&decade=1800")).toBe(200);
  await expect(cards(page)).toHaveText(["עונת 2021/22"]);
});
