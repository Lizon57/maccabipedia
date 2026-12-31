import { expect, type Page, test } from "@playwright/test";
import { entries, toc } from "./contents";
import { paths, SAMPLE } from "./sample";
import { DESKTOP, open, PHONE } from "./sound";

// The competition page on the sample (T134): the football national league has 15 games, the
// volleyball CEV cup 3, the State Cup one and three won seasons, and the basketball league 11, more
// than the page is sent. The blocks it shares with the venue and opponent pages are tested there.

const SEASONS = "section table:has(caption:text-is('עונה אחר עונה')) tbody tr";
const GAMES = "section[aria-label='כל המשחקים'] tbody tr";
const region = (page: Page, name: string) => page.getByRole("region", { name });
const row = (page: Page, name: string) =>
  region(page, "מאזן").getByRole("button", { name, exact: true });
const choice = (page: Page, name: RegExp) =>
  page.getByRole("group", { name: "אילו עונות להציג" }).getByRole("button", { name });

test("a competition of 6 games and more has every block, in order, and a contents list @smoke", async ({
  page,
}) => {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    await open(page, await SAMPLE.busyCompetition());
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ליגה לאומית");
    await expect(page.locator("main h2")).toContainText([
      "עונה אחר עונה",
      "שיאנים",
      "מאזן",
      "משחקים לזכור",
      "כל המשחקים",
    ]);
    await expect
      .poll(() => entries(page))
      .toEqual([
        "#competition-seasons",
        "#competition-leaders-heading",
        "#competition-balance",
        "#competition-memory",
        "#competition-games",
      ]);
  }
  await expect(page.getByRole("link", { name: "מפעלים", exact: true }).last()).toHaveAttribute(
    "href",
    paths.competitions(),
  );
});

test("a small competition has the seasons, the balance and the games; one game has no balance", async ({
  page,
}) => {
  await open(page, await SAMPLE.shortCompetition());
  await expect(page.locator("main h2")).toContainText(["עונה אחר עונה", "מאזן", "כל המשחקים"]);
  await expect(page.locator("main h2")).toHaveCount(3);
  await expect(page.locator(GAMES)).toHaveCount(3);
  await expect(toc(page)).toHaveCount(0);

  await open(page, await SAMPLE.oneGameCompetition());
  await expect(page.locator("main h2")).toContainText(["עונה אחר עונה", "כל המשחקים"]);
  await expect(page.locator("main h2")).toHaveCount(2);
  await expect(page.locator(GAMES)).toHaveCount(1);
});

// Every season of the sample's State Cup is won: what the switch filters is in `model.test.ts`.
test("the switch keeps its press on Back", async ({ page }) => {
  await open(page, await SAMPLE.oneGameCompetition());
  await expect(choice(page, /^כל העונות/)).toHaveAttribute("aria-pressed", "true");
  await choice(page, /^זכיות/).click();
  await expect(choice(page, /^זכיות/)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(SEASONS)).toHaveCount(3);

  await page.locator(`${SEASONS} a[href^="/football/seasons/"]`).first().click();
  await expect(page).toHaveURL(/\/football\/seasons\//);
  await page.goBack();
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await expect(choice(page, /^זכיות/)).toHaveAttribute("aria-pressed", "true");
});

test("a balance row filters the games, and Back keeps the choice and the open list", async ({
  page,
}) => {
  await open(page, await SAMPLE.longGamesCompetition());
  await expect(page.locator(GAMES)).toHaveCount(10);
  await page.getByRole("button", { name: /^הצג הכל.*כל המשחקים|כל המשחקים.*הצג הכל/ }).click();
  await expect(page.locator(GAMES)).toHaveCount(11);
  await row(page, "בית").click();
  await expect(row(page, "בית")).toHaveAttribute("aria-pressed", "true");
  const chosen = await page.locator(GAMES).count();
  expect(chosen).toBeLessThan(11);

  await page.locator(`${GAMES} a[href^="/basketball/games/"]`).first().click();
  await expect(page).toHaveURL(/\/basketball\/games\/\d+$/);
  await page.goBack();
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await expect(row(page, "בית")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(GAMES)).toHaveCount(chosen);
  await row(page, "סך הכול").click();
  await expect(page.locator(GAMES)).toHaveCount(11);
});

test("another sport's address, an unknown ID and a malformed one are 404", async ({ page }) => {
  const busy = await SAMPLE.busyCompetition();
  for (const address of [
    busy.replace("/football/", "/basketball/"),
    "/football/competitions/999999999",
    "/football/competitions/abc",
  ]) {
    const response = await page.goto(address);
    expect(response?.status(), address).toBe(404);
  }
});
