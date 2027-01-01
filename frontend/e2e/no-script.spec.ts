import { expect, type Page, test } from "@playwright/test";
import { paths } from "../src/lib/routes";
import { gamePath, SAMPLE, songPath } from "./sample";

const games = (page: Page) => page.locator('section[aria-labelledby="games-heading"]');

// A reader with scripts off (`@media (scripting: none)`): nothing may need a script to be read.
test.use({ javaScriptEnabled: false });

test.describe("with scripts off", () => {
  test("the skip link takes the reader to the content @smoke", async ({ page }) => {
    await page.goto(SAMPLE.double);
    await page.keyboard.press("Tab");
    await expect(page.locator("a.skip-link")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
  });

  test("a player's three views and every row of them show @smoke", async ({ page }) => {
    await page.goto(await SAMPLE.striker());
    await expect(page.getByRole("tablist")).toBeHidden();
    const views = page.locator('[role="tabpanel"]');
    await expect(views).toHaveCount(3);
    for (const name of ["לפי עונה", "לפי מסגרת", "לפי יריבה"]) {
      await expect(page.getByRole("tabpanel", { name })).toBeVisible();
    }
    const rows = page.locator("tbody tr");
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(10);
    for (const row of await rows.all()) await expect(row).toBeVisible();
  });

  test("an opponent's page shows the whole club's numbers and every game, with no toggle or hint", async ({
    page,
  }) => {
    await page.goto(await SAMPLE.twoNameClub());
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // the toggle, the hint under the balance table and the games' scroll hint do nothing: hidden
    await expect(page.getByRole("group", { name: "סטטיסטיקה לפי שם הקבוצה" })).toBeHidden();
    await expect(page.getByText("אפשר לבחור שורה אחת או יותר")).toBeHidden();
    // the whole club: 7 games in the table, the total row as it is, the names readable
    const rows = page.locator("section[aria-label='כל המשחקים'] tbody tr");
    await expect(rows).toHaveCount(7);
    for (const row of await rows.all()) await expect(row).toBeVisible();
    await expect(page.getByRole("region", { name: "מאזן" }).getByText("ליגה לאומית")).toBeVisible();
    await expect(page.getByRole("heading", { name: "משחקים לזכור" })).toBeVisible();
  });

  test("a competition's page shows its seasons and games, with no switch or button", async ({
    page,
  }) => {
    await page.goto(await SAMPLE.oneGameCompetition());
    await expect(page.getByRole("group", { name: "אילו עונות להציג" })).toBeHidden();
    const seasons = page.locator("table:has(caption:text-is('עונה אחר עונה')) tbody tr");
    await expect(seasons).toHaveCount(3);
    for (const row of await seasons.all()) await expect(row).toBeVisible();
    await expect(page.locator("section[aria-label='כל המשחקים'] tbody tr")).toBeVisible();
  });

  test("a boxscore shows both teams' lineups, at any width @smoke", async ({ page }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(await SAMPLE.fullGame());
      await expect(page.getByRole("tablist", { name: "בחירת קבוצה" })).toBeHidden();
      await expect(page.getByRole("tabpanel", { name: "מכבי תל אביב" })).toBeVisible();
      await expect(page.getByRole("tabpanel", { name: "מכבי חיפה" })).toBeVisible();
    }
  });

  test("the titled players end with their last row, no room for a button", async ({ page }) => {
    await page.goto(paths.cabinet("football"));
    const block = page.getByRole("region", { name: "שיאני התארים" }).first();
    await expect(block.getByRole("button", { name: /^הצג/ })).toHaveCount(0);
    const list = await block.locator("ol").boundingBox();
    const whole = await block.boundingBox();
    if (list === null || whole === null) throw new Error("no titled players");
    // The card's own border only.
    expect(whole.y + whole.height - (list.y + list.height)).toBeLessThan(3);
  });

  test("the fold sign is hidden, and the sections stay open", async ({ page, browser }) => {
    await page.goto(SAMPLE.double);
    await expect(
      page.locator('section[aria-labelledby="squad-heading"] > :first-child svg'),
    ).toBeHidden();
    await expect(page.locator("#games-heading svg")).toBeHidden();
    await expect(page.locator('section[aria-labelledby="squad-heading"] [data-fold]')).toHaveCount(
      0,
    );
    await expect(page.locator("section[data-closed]")).toHaveCount(0);
    await expect(page.locator("#squad-staff-heading")).toBeAttached();
    await expect(games(page).getByRole("tabpanel", { name: "ליגה" })).toBeVisible();
    await expect(games(page).getByRole("tabpanel", { name: "גביע" })).toBeVisible();

    // The same page with scripts on has the sign: the check above is not vacuous.
    const context = await browser.newContext({ javaScriptEnabled: true });
    try {
      const scripted = await context.newPage();
      await scripted.goto(SAMPLE.double);
      await expect(
        scripted.locator('section[aria-labelledby="squad-heading"] > :first-child svg'),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test("an address with no page is a 404 in the HTML, with the site around it @smoke", async ({
    page,
  }) => {
    // An unknown address, an unknown game, season, player and song, and the malformed ones: the
    // gate answers them (T18), so no page runs and no script is needed to see it.
    for (const address of [
      "/nope",
      "/football/games/999999999",
      "/football/games/abc",
      "/cricket/games/1",
      "/football/seasons/1975-76",
      "/basketball/seasons/abc",
      "/football/opponents/999999999",
      "/football/opponents/abc",
      "/football/competitions/999999999",
      "/players/999999999",
      "/coaches/999999999",
      "/songs/999999999",
      "/songs/abc",
    ]) {
      const response = await page.goto(address);
      expect(response?.status(), address).toBe(404);
      await expect(page.getByRole("heading", { name: "העמוד לא נמצא" }), address).toBeVisible();
      await expect(page.getByRole("navigation", { name: "תפריט ראשי" }), address).toBeAttached();
      const main = page.locator("#main-content");
      for (const href of [
        "/seasons",
        "/opponents",
        "/venues",
        "/players",
        "/songs",
        "/titles",
        SAMPLE.newest,
      ]) {
        await expect(main.locator(`a[href="${href}"]`), address).toBeVisible();
      }
      await expect(main.getByText("נסו שוב"), address).toHaveCount(0);
    }
  });

  test("the tickets portal filters by its links and its form", async ({ page }) => {
    await page.goto("/tickets");
    const box = page.getByRole("search", { name: "חיפוש וסינון" });
    await box.getByRole("link", { name: /^מנויים/ }).click();
    await expect(page).toHaveURL(/kind=card#results$/);
    await expect(page.locator("#results-title")).toHaveText("מנוי אחד");
    await box.getByRole("searchbox").fill("יהוד");
    await box.getByRole("button", { name: "חיפוש" }).click();
    await expect(page).toHaveURL(/q=.+/);
    await expect(page.locator("#results-title")).toBeVisible();
  });

  test("the posters portal filters by its links and its form", async ({ page }) => {
    await page.goto("/posters?season=1976-77");
    const box = page.getByRole("search", { name: "חיפוש וסינון" });
    await expect(page.locator("#results-title")).toHaveText("2 כרזות");
    await box.getByRole("searchbox").fill("חיפה");
    await box.getByRole("button", { name: "חיפוש" }).click();
    await expect(page).toHaveURL(/\/posters\?.*q=.+/);
    await expect(page.locator("#results-title")).toHaveText("כרזה אחת");
  });

  test("the library changes branch by its chip", async ({ page }) => {
    await page.goto("/library");
    await page.getByRole("link", { name: /^כדורסל 2/ }).click();
    await expect(page).toHaveURL(/\/library\?sport=basketball$/);
    await expect(page.getByRole("link", { name: "סרט על עונה" })).toBeVisible();
  });

  test("a ticket and a season card are plain links, to the game and to the picture", async ({
    page,
  }) => {
    await page.goto("/tickets?season=1976-77");
    const tiles = page.locator("#results ul > li");
    await expect(tiles.filter({ hasText: "מנוי" }).getByRole("link")).toHaveAttribute(
      "href",
      /\/collectibles\/64383-/,
    );
    await tiles.getByRole("link", { name: "הפועל יהוד" }).click();
    await expect(page).toHaveURL(await gamePath("football", 8256));
  });

  test("a song shows its chords and tabs without the switch, and each video is a link", async ({
    page,
    browser,
  }) => {
    await page.goto(await songPath(SAMPLE.fullSongId));
    await expect(page.getByRole("switch")).toBeHidden();
    await expect(
      page.locator("#words-heading").locator("xpath=../..").locator("b[dir=ltr]").first(),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "טאבים לגיטרה" })).toBeVisible();
    const video = page
      .locator('section[aria-labelledby="videos-heading"]')
      .getByRole("link")
      .first();
    await expect(video).toHaveAttribute("href", /^https:\/\/www\.youtube\.com\/watch\?v=/);
    await expect(page.locator("iframe")).toHaveCount(0);

    // The same page with scripts on hides them at first: the check above is not vacuous.
    const context = await browser.newContext({ javaScriptEnabled: true });
    try {
      const scripted = await context.newPage();
      await scripted.goto(await songPath(SAMPLE.fullSongId));
      await expect(scripted.getByRole("switch")).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
