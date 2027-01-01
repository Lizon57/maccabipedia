import { expect, type Page, test } from "@playwright/test";
import { coachPath, gamePath, paths, playerPath, SAMPLE } from "./sample";
import { DESKTOP, open, PHONE } from "./sound";

// The coach page on the sample (T135): יעקב גרונדמן led 9 games, אברהם גרנט 2 (1993/94), one coach a
// single game, נפתלי ולדינגר 19 volleyball games, more than the page is sent. The blocks it shares
// with the player page and the lists of games are tested there.

const ROWS = "section[aria-label='כל המשחקים'] tbody tr";
const headings = (page: Page) => page.locator("main h2:visible");

test("a coach of 6 games and more has every block, in order @smoke", async ({ page }) => {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    await open(page, await SAMPLE.coach());
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("יעקב גרונדמן");
    await expect(headings(page)).toContainText(["אירועים בולטים", "קריירה במכבי", "כל המשחקים"]);
    await expect(page.locator(ROWS)).toHaveCount(9);
  }
  await expect(page.locator("#site-nav [aria-current]")).toContainText("שחקנים וצוות");
});

test("a coach of one game has no career, only the game's row", async ({ page }) => {
  await open(page, await coachPath("football", 9301004));
  await expect(page.locator(ROWS)).toHaveCount(1);
  await expect(page.locator(`${ROWS} a[href^="/football/games/"]`)).toHaveCount(1);
  await expect(page.locator("#career-heading, #moments-heading")).toHaveCount(0);
});

test("the season's staff card leads to a coach of 2 games: a career, no high points", async ({
  page,
}) => {
  await open(page, SAMPLE.older);
  const card = page.getByRole("region", { name: "הצוות המקצועי" });
  await card.getByRole("link", { name: "אברהם גרנט" }).click();
  await expect(page).toHaveURL(/\/coaches\/\d+$/);
  await expect(page.locator("#career-heading")).toBeVisible();
  await expect(page.locator("#moments-heading")).toHaveCount(0);
  await expect(page.locator(ROWS)).toHaveCount(2);
});

test("a long list shows its newest games, and the rest on a press", async ({ page }) => {
  await open(page, await coachPath("volleyball", 9303112));
  await expect(page.locator(ROWS)).toHaveCount(10);
  await page.getByRole("button", { name: /^הצג הכל.*כל המשחקים|כל המשחקים.*הצג הכל/ }).click();
  await expect.poll(() => page.locator(ROWS).count()).toBeGreaterThan(10);
});

test("Maccabi's coach on a game leads to his page, the opponent's is plain text", async ({
  page,
}) => {
  const coach = await SAMPLE.coach();
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    await open(page, await SAMPLE.fullGame());
    await expect(page.locator(`main a[href="${coach}"]:visible`)).toHaveText("יעקב גרונדמן");
    await expect(page.locator('main a[href^="/coaches/"]')).toHaveCount(1);
  }
  await page.locator(`main a[href="${coach}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${coach}$`));
  // A game with no lineup: the coaches card.
  await open(page, await gamePath("football", 8261));
  await expect(page.getByRole("region", { name: /^(מאמן|מאמנים)$/ }).getByRole("link")).toHaveCount(
    1,
  );
});

test("the current coach on the players page leads to his page, a finger's height", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await open(page, paths.players());
  const link = page.locator("section[aria-labelledby='squad-heading'] a[href^='/coaches/']");
  await expect(link).toHaveText("פטריק ואן לוון");
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("פטריק ואן לוון");
});

test("one who played and coached: a card on each page leads to the other", async ({ page }) => {
  await open(page, await playerPath("football", 8254, "שוער"));
  await page.getByRole("link", { name: /שוער גם אימן את מכבי/ }).click();
  await expect(page).toHaveURL(/\/coaches\/\d+$/);
  await page.getByRole("link", { name: /שוער גם שיחק במכבי/ }).click();
  await expect(page).toHaveURL(/\/players\/\d+$/);
});

test("a player who never coached, an unknown ID and a malformed one are 404", async ({ page }) => {
  const player = (await SAMPLE.striker()).replace("/players/", "/coaches/");
  for (const address of [player, "/coaches/999999999", "/coaches/abc"]) {
    const response = await page.goto(address);
    expect(response?.status(), address).toBe(404);
  }
});
