import { expect, type Page, test } from "@playwright/test";
import { open, PHONE } from "./sound";

// The venues portal on the sample (T146); what it shares with the opponents portal is tested in
// `opponents.spec.ts`. Football has 7 places: בלומפילד (8 games, all at home, home for a season under
// its two names), ימק"א and רמת גן (3 each; רמת גן was home and neutral), four met once.
const names = (page: Page) => page.locator("#filter-results h3");
const homes = (page: Page) => page.getByRole("region", { name: "הבתים של מכבי" }).locator("h3");
const panel = (page: Page) => page.locator("#filter-panel");
const option = (page: Page, name: RegExp) => panel(page).getByRole("link", { name });

test("the homes over every place of the branch, with what is known of each", async ({ page }) => {
  await open(page, "/venues");
  await expect(page.getByRole("heading", { level: 1, name: "מתקנים" })).toBeVisible();
  await expect(page.locator("#site-nav [aria-current]")).toContainText("מכבי תל אביב");
  await expect(homes(page)).toHaveText(["אצטדיון בלומפילד", "אצטדיון רמת גן"]);
  // a home tile counts the games as the home team: 1 of the 3 at רמת גן
  const tiles = page.getByRole("region", { name: "הבתים של מכבי" }).getByRole("listitem");
  await expect(tiles.last()).toContainText("משחק בית אחד");
  await expect(names(page)).toHaveCount(7);
  const card = page.locator("#filter-results li:has(h3)").first();
  await expect(card).toContainText(/\d\s*משחקים/);
  // every card and home tile leads to the place's page
  const links = page.locator('#filter-results h3 a[href^="/football/venues/"]');
  await expect(links).toHaveCount(7);
  await expect(homes(page).locator('a[href^="/football/venues/"]')).toHaveCount(2);
  await links.first().click();
  await expect(page.getByRole("heading", { level: 1, name: "אצטדיון בלומפילד" })).toBeVisible();
});

test("what was played there is a filter, and the homes stay as they are", async ({ page }) => {
  await open(page, "/venues");
  await panel(page).locator("summary", { hasText: "עוד סינונים" }).click();
  await option(page, /^מגרש נייטרלי/).click();
  await expect(page).toHaveURL(/\/venues\?place=neutral#results$/);
  await expect(names(page)).toHaveText(["אצטדיון רמת גן"]);
  await expect(homes(page)).toHaveCount(2);
  await option(page, /^מגרש נייטרלי/).click();
  await expect(names(page)).toHaveCount(7);
});

test("the hall has one name, and its other names find it", async ({ page }) => {
  await open(page, "/venues?sport=basketball");
  await expect(homes(page)).toHaveText(["יד אליהו"]);
  await page.getByRole("searchbox", { name: "חיפוש מתקן" }).fill("נוקיה");
  await expect(names(page)).toHaveText(["יד אליהו"]);
});

test("the menu opens the portal at each of the three branches", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await open(page, "/venues?sport=volleyball");
  await expect(homes(page)).toHaveText(["מכבי הישן"]);
  for (const href of ["/venues", "/venues?sport=basketball", "/venues?sport=volleyball"]) {
    await expect(page.locator(`header a[href="${href}"]`).first()).toBeAttached();
  }
});
