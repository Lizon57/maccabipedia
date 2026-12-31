import { expect, type Page, test } from "@playwright/test";
import { entries, toc } from "./contents";
import { paths, SAMPLE } from "./sample";
import { DESKTOP, open, PHONE } from "./sound";

// The venue page on the sample (T148): בלומפילד has 8 games, ימק"א 3, אסטנה ארנה one, and the
// basketball hall 11, more than the page is sent. The blocks it shares with the opponent page are
// tested in `opponent.spec.ts` and `leaders.spec.ts`.

const ROWS = "section[aria-label='כל המשחקים'] tbody tr";
const region = (page: Page, name: string) => page.getByRole("region", { name });
const row = (page: Page, name: string) =>
  region(page, "מאזן").getByRole("button", { name, exact: true });

test("a busy place has every block, in order, and a contents list to them @smoke", async ({
  page,
}) => {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    await open(page, await SAMPLE.busyVenue());
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("אצטדיון בלומפילד");
    await expect(page.locator("main h2")).toContainText([
      "שיאנים",
      "מאזן",
      "משחקים לזכור",
      "כל המשחקים",
    ]);
    await expect
      .poll(() => entries(page))
      .toEqual(["#venue-leaders-heading", "#venue-balance", "#venue-memory", "#venue-games"]);
  }
  await expect(page.locator("#site-nav [aria-current]")).toContainText("מכבי תל אביב");
  await expect(page.getByRole("link", { name: "מתקנים", exact: true }).last()).toHaveAttribute(
    "href",
    paths.venues(),
  );
});

test("a small place has the balance and the games, a place of one game only its list", async ({
  page,
}) => {
  await open(page, await SAMPLE.shortVenue());
  await expect(region(page, "מאזן")).toBeVisible();
  await expect(page.locator(ROWS)).toHaveCount(3);
  await expect(page.locator("#venue-leaders-heading, #venue-memory")).toHaveCount(0);
  await expect(toc(page)).toHaveCount(0);

  await open(page, await SAMPLE.oneGameVenue());
  await expect(page.locator(ROWS)).toHaveCount(1);
  await expect(page.locator("main h2")).toHaveCount(1);
  await expect(page.locator(`${ROWS} a[href^="/football/games/"]`)).toHaveCount(1);
});

test("a row filters the list, and Back keeps the choice and the open list", async ({ page }) => {
  await open(page, await SAMPLE.longGamesVenue());
  await expect(page.locator(ROWS)).toHaveCount(10);
  await page.getByRole("button", { name: /^הצג הכל.*כל המשחקים|כל המשחקים.*הצג הכל/ }).click();
  await expect(page.locator(ROWS)).toHaveCount(11);
  await row(page, "בית").click();
  await expect(row(page, "בית")).toHaveAttribute("aria-pressed", "true");
  const chosen = await page.locator(ROWS).count();
  expect(chosen).toBeLessThan(11);

  await page.locator(`${ROWS} a[href^="/basketball/games/"]`).first().click();
  await expect(page).toHaveURL(/\/basketball\/games\/\d+$/);
  await page.goBack();
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await expect(row(page, "בית")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(ROWS)).toHaveCount(chosen);
  await row(page, "סך הכול").click();
  await expect(page.locator(ROWS)).toHaveCount(11);
});

test("the venue on a game and in an opponent's games leads here, an opponent here to his page", async ({
  page,
}) => {
  const busy = await SAMPLE.busyVenue();
  await open(page, await SAMPLE.longListGame());
  await expect(page.locator(`main a[href="${busy}"]`)).toHaveText("אצטדיון בלומפילד");
  await open(page, await SAMPLE.twoNameClub());
  await expect(page.locator(`${ROWS} a[href*="/venues/"]`).first()).toBeVisible();
  await open(page, busy);
  await page.locator(`${ROWS} a[href^="/football/opponents/"]`).first().click();
  await expect(page).toHaveURL(/\/football\/opponents\/\d+$/);
});

test("another sport's address, an unknown ID and a malformed one are 404", async ({ page }) => {
  const busy = await SAMPLE.busyVenue();
  for (const address of [
    busy.replace("/football/", "/basketball/"),
    "/football/venues/999999999",
    "/football/venues/abc",
  ]) {
    const response = await page.goto(address);
    expect(response?.status(), address).toBe(404);
  }
});
