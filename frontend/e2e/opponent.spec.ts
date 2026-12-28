import { expect, type Page, test } from "@playwright/test";
import { entries, jump, landing, toc } from "./contents";
import { gamePath, memberOpponentPath, opponentPath } from "./sample";
import {
  axeViolations,
  frames,
  open,
  problems,
  ready,
  UNBUILT_ENTRIES,
  watchErrors,
} from "./sound";

// The sample's club of two names (tests/sample.py): `הפועל יהוד` five games, `יהוד החדשה` two (the
// last one and a State Cup game), seven official games. 8254's `מכבי חיפה` has one name, two games.
const OLD = "הפועל יהוד";
const NEW = "יהוד החדשה";
const LEAGUE = "ליגה לאומית";
const CUP = "גביע המדינה";
const TWO_NAMES = () => opponentPath("football", 8255);
const ONE_NAME = () => opponentPath("football", 8254);

const GAMES = "section[aria-label='כל המשחקים'] tbody tr";

const balance = (page: Page) => page.getByRole("region", { name: "מאזן" });
const row = (page: Page, name: string) => balance(page).getByRole("button", { name, exact: true });
const toggle = (page: Page) => page.getByRole("group", { name: "סטטיסטיקה לפי שם הקבוצה" });
const hero = (page: Page) => page.locator("section[aria-labelledby='opponent-title']");
/** axe from the top of the page: scrolled, the header lies over the breadcrumb and axe reads its
 * blue as the text's background. `axeViolations` itself waits for the header to settle. */
async function axeAtTop(page: Page): Promise<string[]> {
  await page.evaluate(() => window.scrollTo(0, 0));
  return axeViolations(page);
}

test("the contents list the sections of the chosen name, and lead to them", async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, await TWO_NAMES());
    const all = await entries(page);
    expect(all).toContain("#opponent-memory");
    // Every address is a section of the page, in the page's order.
    const sections = await page
      .locator("main section > div > h2, main h2")
      .evaluateAll((titles) => titles.map((title) => `#${title.id}`));
    expect(all).toEqual(sections.filter((id) => all.includes(id)));
    await jump(page, "#opponent-games");
    await expect(page.locator("#opponent-games")).toBeInViewport();
    const place = await landing(page, "opponent-games");
    expect(place.covered).toBe(false);
    if (width === 390) {
      await expect(toc(page).locator("summary").first()).toHaveText("תוכן עניינים: כל המשחקים");
    }
    // A name with too few games to remember has no such place.
    await page.evaluate(() => window.scrollTo(0, 0));
    await toggle(page)
      .getByRole("button", { name: new RegExp(`^${OLD}`) })
      .click();
    await expect.poll(() => entries(page)).not.toContain("#opponent-memory");
  }
});

const clearButton = (page: Page) => page.getByRole("button", { name: /הסרת הסינון/ });

for (const width of [390, 1280]) {
  test.describe(`the opponent page at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("the name toggle changes the box, the facts, the tables and the memory games, not the title @smoke", async ({
      page,
    }) => {
      await open(page, await TWO_NAMES());
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW);
      await expect(toggle(page).getByRole("button")).toHaveText([
        /^כל השמות\s*7$/,
        new RegExp(`^${NEW}\\s*2$`),
        new RegExp(`^${OLD}\\s*5$`),
      ]);
      await expect(toggle(page).getByRole("button", { name: /^כל השמות/ })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(hero(page).locator("p").filter({ hasText: "משחקים" }).first()).toContainText(
        "7",
      );
      await expect(page.locator(GAMES)).toHaveCount(7);
      await expect(page.getByRole("heading", { name: "משחקים לזכור" })).toBeVisible();

      await toggle(page)
        .getByRole("button", { name: new RegExp(`^${OLD}`) })
        .click();
      await expect(
        toggle(page).getByRole("button", { name: new RegExp(`^${OLD}`) }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(hero(page)).toContainText("5");
      await expect(page.locator(GAMES)).toHaveCount(5);
      // five games or fewer: no memory games; this name never met in a cup
      await expect(page.getByRole("heading", { name: "משחקים לזכור" })).toHaveCount(0);
      await expect(row(page, CUP)).toHaveCount(0);
      // what the name does not change
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW);
      await expect(page.getByRole("heading", { name: "פריטי אספנות" })).toBeVisible();
      // the name column tells the names apart
      await expect(
        page.locator("section[aria-label='כל המשחקים'] tbody td:nth-child(7)"),
      ).toHaveText(Array(5).fill(OLD));

      await toggle(page)
        .getByRole("button", { name: /^כל השמות/ })
        .click();
      await expect(page.locator(GAMES)).toHaveCount(7);
      await expect(page.getByRole("heading", { name: "משחקים לזכור" })).toBeVisible();
    });

    test("two rows of a kind add up, the two kinds narrow, the total and × clear, a second press lets go", async ({
      page,
    }) => {
      await open(page, await TWO_NAMES());
      const games = page.locator("#opponent-games");
      await expect(row(page, "סך הכול")).toHaveAttribute("aria-pressed", "true");

      await row(page, LEAGUE).click();
      await expect(row(page, "סך הכול")).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator(GAMES)).toHaveCount(6);
      await expect(games).toContainText("6");
      await expect(balance(page)).toContainText(`נבחר: ${LEAGUE}`);
      await expect(balance(page).getByRole("link", { name: "ל־6 המשחקים ברשימה" })).toBeVisible();

      await row(page, CUP).click(); // of the same kind: games of either
      await expect(page.locator(GAMES)).toHaveCount(7);
      await expect(balance(page)).toContainText(`נבחר: ${LEAGUE}, ${CUP}`);

      await row(page, "בית").click(); // the other kind: narrows. Home games are 8255 8261 8267 8953
      await expect(page.locator(GAMES)).toHaveCount(4);
      await row(page, "חוץ").click(); // of the same kind as home: home or away, both leagues' and cup
      await expect(page.locator(GAMES)).toHaveCount(7);
      await row(page, "חוץ").click(); // a second press lets go
      await expect(row(page, "חוץ")).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator(GAMES)).toHaveCount(4);

      // The numbers of the table, the facts and the memory games never move with the choice.
      await expect(balance(page).locator("tfoot td").first()).toHaveText("7");
      await expect(page.getByRole("heading", { name: "משחקים לזכור" })).toBeVisible();

      await row(page, LEAGUE).click();
      await row(page, CUP).click();
      await row(page, "בית").click();
      await row(page, "חוץ").click();
      await expect(page.locator(GAMES)).toHaveCount(3); // away games: 8256, 8273, 8935
      await row(page, "בית").click();
      await expect(page.locator(GAMES)).toHaveCount(7);

      // The "×" button names the choice (in the table's order); it clears it, and focus goes to
      // the games title.
      await expect(clearButton(page)).toContainText("בית, חוץ");
      await clearButton(page).click();
      await expect(clearButton(page)).toHaveCount(0);
      await expect(page.locator(GAMES)).toHaveCount(7);
      await expect(page.locator("#opponent-games-focus")).toBeFocused();
      await expect(row(page, "סך הכול")).toHaveAttribute("aria-pressed", "true");
      await expect(balance(page)).toContainText("אפשר לבחור שורה אחת או יותר");

      // A choice that fits no game says so, and the total clears it too.
      await row(page, CUP).click();
      await row(page, "בית").click(); // the only cup game was away
      await expect(page.getByText("אין משחקים שמתאימים לבחירה")).toBeVisible();
      await expect(page.locator(GAMES)).toHaveCount(0);
      await expect(clearButton(page)).toBeVisible();
      await expect(balance(page).getByRole("link")).toHaveCount(0);
      await row(page, "סך הכול").click();
      await expect(page.locator(GAMES)).toHaveCount(7);
      await expect(row(page, "סך הכול")).toHaveAttribute("aria-pressed", "true");
    });

    test("changing the name keeps the chosen rows that name has and drops the rest", async ({
      page,
    }) => {
      await open(page, await TWO_NAMES());
      await row(page, LEAGUE).click();
      await row(page, CUP).click();
      await row(page, "בית").click();
      await toggle(page)
        .getByRole("button", { name: new RegExp(`^${OLD}`) })
        .click();
      // the old name has the league and home, no cup: league + home of the old name is 8255 8261 8267
      await expect(row(page, LEAGUE)).toHaveAttribute("aria-pressed", "true");
      await expect(row(page, "בית")).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator(GAMES)).toHaveCount(3);
      await expect(clearButton(page)).toContainText(`${LEAGUE}, בית`);
      await toggle(page)
        .getByRole("button", { name: /^כל השמות/ })
        .click();
      // the cup was dropped and does not come back
      await expect(row(page, CUP)).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator(GAMES)).toHaveCount(4); // league + home
    });

    test("the chosen name and rows survive opening a game and Back, not a reload @smoke", async ({
      page,
    }) => {
      const address = await TWO_NAMES();
      await open(page, address);
      await toggle(page)
        .getByRole("button", { name: new RegExp(`^${OLD}`) })
        .click();
      await row(page, LEAGUE).click();
      await row(page, "חוץ").click();
      await expect(page.locator(GAMES)).toHaveCount(2); // 8256 and 8935
      await page.locator(`${GAMES} a[href^="/football/games/"]`).first().click();
      await expect(page).toHaveURL(/\/football\/games\/\d+$/);
      await page.goBack();
      await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
      await expect(
        toggle(page).getByRole("button", { name: new RegExp(`^${OLD}`) }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(row(page, LEAGUE)).toHaveAttribute("aria-pressed", "true");
      await expect(row(page, "חוץ")).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator(GAMES)).toHaveCount(2);

      await page.reload();
      await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
      await expect(page.locator(GAMES)).toHaveCount(7);
      await expect(row(page, "סך הכול")).toHaveAttribute("aria-pressed", "true");
    });

    test("the link to the games scrolls and focuses the title, and Back from a game still works", async ({
      page,
    }) => {
      await open(page, await TWO_NAMES());
      await row(page, "בית").click();
      const before = page.url();
      await balance(page)
        .getByRole("link", { name: /המשחקים ברשימה/ })
        .click();
      await expect(page.locator("h2#opponent-games")).toBeFocused();
      expect(page.url()).toBe(before); // no `#` entry in the history
      await page.locator(`${GAMES} a[href^="/football/games/"]`).first().click();
      await expect(page).toHaveURL(/\/football\/games\/\d+$/);
      await page.goBack();
      await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
      expect(page.url()).toBe(before);
      await expect(row(page, "בית")).toHaveAttribute("aria-pressed", "true");
    });

    test("a row is 44px high", async ({ page }) => {
      await open(page, await TWO_NAMES());
      for (const button of await balance(page).getByRole("button").all()) {
        const box = await button.locator("xpath=ancestor::tr").boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(43.5);
        expect(box?.height).toBeLessThanOrEqual(45);
      }
    });

    test("a choice with no games, then the total, opens the table at the top", async ({ page }) => {
      await open(page, await TWO_NAMES());
      // The sample's table never scrolls: its box is made short, so one cup game does.
      await page.addStyleTag({
        content: "section[aria-label='כל המשחקים'] { max-block-size: 60px !important; }",
      });
      const region = page.locator("section[aria-label='כל המשחקים']");
      await row(page, CUP).click();
      await expect(page.locator(GAMES)).toHaveCount(1);
      await region.evaluate((el) => {
        el.scrollTop = 20;
      });
      expect(await region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      // two frames, so the place is kept for Back
      await page.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      );
      await row(page, "בית").click(); // the cup game was away: no games
      await expect(page.getByText("אין משחקים שמתאימים לבחירה")).toBeVisible();
      await row(page, "סך הכול").click();
      await expect(page.locator(GAMES)).toHaveCount(7);
      expect(
        await page.locator("section[aria-label='כל המשחקים']").evaluate((el) => el.scrollTop),
      ).toBe(0);
    });

    test("a table the browser has not drawn keeps its place and resets like any other (T77)", async ({
      page,
    }) => {
      await open(page, await TWO_NAMES());
      // The sample's table is short and near the top: made tall in the page and pushed far down,
      // drawn by the browser only when near the screen, as a club with many games is.
      // The browser skips the wrapper round the region, as `DataTable deferred` makes it.
      await page.addStyleTag({
        content: `div:has(> section[aria-label='כל המשחקים']) {
          margin-block-start: 3000px; content-visibility: auto;
          contain-intrinsic-block-size: auto 120px; }
          section[aria-label='כל המשחקים'] { max-block-size: 120px !important; }
          section[aria-label='כל המשחקים'] tbody tr { block-size: 80px; }`,
      });
      const region = page.locator("section[aria-label='כל המשחקים']");
      const place = () => region.evaluate((el) => el.scrollTop);
      const frames = () =>
        page.evaluate(
          () =>
            new Promise<void>((done) =>
              requestAnimationFrame(() => requestAnimationFrame(() => done())),
            ),
        );
      const see = async () => {
        await region.scrollIntoViewIfNeeded();
        await frames();
      };
      const up = async () => {
        await page.evaluate(() => window.scrollTo(0, 0));
        await frames();
      };

      // 1. A new list opens at the top, though the table was skipped when the choice was made.
      await see();
      await region.evaluate((el) => {
        el.scrollTop = 200;
      });
      await frames();
      expect(await place()).toBeGreaterThan(0);
      await up();
      await row(page, "בית").click();
      await see();
      expect(await place()).toBe(0);

      // 2. Back brings the place back, though the table was skipped when it was left and read 0.
      await row(page, "סך הכול").click();
      await see();
      await region.evaluate((el) => {
        el.scrollTop = 200;
      });
      await frames();
      const kept = await place();
      expect(kept).toBeGreaterThan(0);
      await up();
      await page
        .locator("section[aria-labelledby='opponent-leaders-heading'] a[href*='/players/']")
        .first()
        .evaluate((link) => (link as HTMLElement).click());
      await expect(page).toHaveURL(/\/players\//);
      await page.goBack();
      await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
      await see();
      expect(await place()).toBe(kept);

      // The trap: after Back and before the table is drawn, a choice starts a new list at the top.
      await up();
      await row(page, "בית").click();
      await see();
      expect(await place()).toBe(0);

      // A link of the table, focused from the top of the page, ends inside the table's box: the
      // draw does not pull the table back to a place it had.
      await up();
      await region.evaluate((el) => {
        el.scrollTop = 0;
      });
      const last = region.locator("a[href]").last();
      await last.focus();
      await frames();
      const inside = await last.evaluate((link) => {
        const box = (link.closest("section") as HTMLElement).getBoundingClientRect();
        const at = link.getBoundingClientRect();
        return at.top >= box.top - 1 && at.bottom <= box.bottom + 1;
      });
      expect(inside).toBe(true);
    });

    test("the keyboard chooses a name and rows and reaches the table", async ({ page }) => {
      await open(page, await TWO_NAMES());
      const name = toggle(page).getByRole("button", { name: new RegExp(`^${OLD}`) });
      await name.focus();
      await page.keyboard.press("Enter");
      await expect(name).toHaveAttribute("aria-pressed", "true");
      const league = row(page, LEAGUE);
      await league.focus();
      await page.keyboard.press("Space");
      await expect(league).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Enter");
      await expect(league).toHaveAttribute("aria-pressed", "false");
      // the row's button shows a focus ring on its row
      await league.focus();
      const outline = await league.evaluate(
        (button) => getComputedStyle(button.closest("tr") as Element).outlineStyle,
      );
      expect(outline).toBe("solid");
      // the games table is one tab stop, named, that scrolls
      const region = page.locator("section[aria-label='כל המשחקים']");
      await region.focus();
      await expect(region).toBeFocused();
    });

    test("is sound, axe clean, and never scrolls sideways, in every state @smoke", async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, await TWO_NAMES());
      expect(await problems(page, errors)).toEqual([]);
      expect(await axeAtTop(page)).toEqual([]);
      await toggle(page)
        .getByRole("button", { name: new RegExp(`^${OLD}`) })
        .click();
      await row(page, LEAGUE).click();
      await row(page, "חוץ").click();
      expect(await problems(page, errors)).toEqual([]);
      expect(await axeAtTop(page)).toEqual([]);
      await toggle(page)
        .getByRole("button", { name: /^כל השמות/ })
        .click();
      await row(page, "סך הכול").click();
      await row(page, CUP).click();
      await row(page, "בית").click();
      await page.getByText("אין משחקים שמתאימים לבחירה").waitFor();
      expect(await problems(page, errors)).toEqual([]);
      expect(await axeAtTop(page)).toEqual([]);
    });

    test("a club of one name has no toggle; one of 5 games or fewer has no memory games", async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, await ONE_NAME());
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("מכבי חיפה");
      await expect(page.getByRole("group", { name: "סטטיסטיקה לפי שם הקבוצה" })).toHaveCount(0);
      await expect(page.locator(GAMES)).toHaveCount(2);
      await expect(page.getByRole("heading", { name: "משחקים לזכור" })).toHaveCount(0);
      await expect(page.locator("section[aria-label='כל המשחקים'] thead th")).toHaveCount(8 - 1);
      expect(await problems(page, errors)).toEqual([]);
      expect(await axeAtTop(page)).toEqual([]);
    });
  });
}

test.describe("the sizes of the page", () => {
  test("a phone leaves out the goals column and scrolls the games table sideways, date kept", async ({
    browser,
  }) => {
    const phone = await browser.newContext({
      viewport: { width: 390, height: 900 },
      hasTouch: true,
    });
    try {
      const page = await phone.newPage();
      await open(page, await TWO_NAMES());
      await expect(balance(page).getByRole("columnheader", { name: "שערים" })).toBeHidden();
      await expect(page.getByText("אפשר לגלול את הטבלה הצידה")).toBeVisible();
      const region = page.locator("section[aria-label='כל המשחקים']");
      expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
      await region.evaluate((el) => {
        el.scrollLeft = -300; // right to left: scrolling to the end side is negative
      });
      const kept = await region.evaluate((el) => {
        const date = el.querySelector("tbody th");
        if (date === null) return false;
        const box = date.getBoundingClientRect();
        const frame = el.getBoundingClientRect();
        return box.right <= frame.right + 1 && box.left >= frame.left;
      });
      expect(kept, "the date column stays in view").toBe(true);
    } finally {
      await phone.close();
    }
  });

  test("a desktop shows the goals column, no hint and the balance beside the memory games", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, await TWO_NAMES());
    await expect(balance(page).getByRole("columnheader", { name: "שערים" })).toBeVisible();
    await expect(page.getByText("אפשר לגלול את הטבלה הצידה")).toBeHidden();
    const [table, memory] = await Promise.all([
      balance(page).boundingBox(),
      page.getByRole("region", { name: "משחקים לזכור" }).boundingBox(),
    ]);
    expect(table && memory && Math.abs(table.y - memory.y) < 4).toBe(true);
  });
});

test.describe("who links here", () => {
  test("the opponent's name on the game page leads to the club's page", async ({ page }) => {
    await open(page, await gamePath("football", 8273));
    await page.getByRole("link", { name: NEW }).first().click();
    await expect(page).toHaveURL(await TWO_NAMES());
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEW);
  });

  test("a club met only in a friendly has no page, so its name is no link", async ({ page }) => {
    await open(page, await gamePath("football", 23838));
    await expect(page.getByText("הירנביין").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "הירנביין" })).toHaveCount(0);
  });

  test("a club's page is a 404 for another sport's address and for a member ID", async ({
    page,
  }) => {
    const club = await TWO_NAMES();
    for (const address of [
      club.replace("/football/", "/basketball/"),
      await memberOpponentPath(NEW),
      "/football/opponents/999999999",
      "/football/opponents/abc",
    ]) {
      const response = await page.goto(address);
      expect(response?.status(), address).toBe(404);
    }
  });
});

// The leaders block (T60): the sample's club of two names has appearances and goals in every view
// (all names: Striker 3 goals; the old name 1; the new name 2).
const leaders = (page: Page) => page.locator("section[aria-labelledby='opponent-leaders-heading']");
const goalsTop = (page: Page) =>
  leaders(page)
    .locator("h3:visible", { hasText: "שערים" })
    .first()
    .locator("xpath=../..")
    .locator("ol > li")
    .first()
    .locator("span")
    .last();
const nameButton = (page: Page, name: string) =>
  toggle(page).getByRole("button", { name: new RegExp(`^${name}`) });

for (const width of [390, 768, 1280]) {
  test.describe(`the leaders on the opponent page at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("stands under the collectible tiles and above the balance, and the page does not scroll sideways @smoke", async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, await TWO_NAMES());
      const top = (locator: ReturnType<Page["locator"]>) =>
        locator.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
      const tiles = await top(page.locator("section[aria-labelledby='opponent-collect']"));
      const block = await top(leaders(page));
      const record = await top(balance(page));
      expect(tiles).toBeLessThan(block);
      expect(block).toBeLessThan(record);
      expect(await problems(page, errors)).toEqual([]);
    });
  });
}

test.describe("the leaders follow the name, not the balance rows", () => {
  test("a name changes the lists and starts again at 'all', a balance row does not", async ({
    page,
  }) => {
    await open(page, await TWO_NAMES());
    await expect(goalsTop(page)).toHaveText("3");
    // the cup tab, then another name: the new block starts at "כל הרשמיים"
    await leaders(page).getByRole("tab", { name: "גביע" }).click();
    await expect(leaders(page).getByRole("tab", { name: "גביע" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await nameButton(page, NEW).click();
    await expect(leaders(page).getByRole("tab", { name: "כל הרשמיים" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(goalsTop(page)).toHaveText("2");
    await nameButton(page, OLD).click();
    await expect(goalsTop(page)).toHaveText("1");
    // Back to all names: that view keeps the cup tab it was left on (2 goals in the cup)
    await nameButton(page, "כל השמות").click();
    await expect(leaders(page).getByRole("tab", { name: "גביע" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(goalsTop(page)).toHaveText("2");
    await leaders(page).getByRole("tab", { name: "כל הרשמיים" }).click();
    await expect(goalsTop(page)).toHaveText("3");
    // a balance row narrows the games and leaves the leaders as they are
    await row(page, CUP).click();
    await expect(page.locator(GAMES)).toHaveCount(1);
    await expect(goalsTop(page)).toHaveText("3");
  });

  test("Back brings back the name and the block", async ({ page }) => {
    await open(page, await TWO_NAMES());
    await nameButton(page, OLD).click();
    await expect(goalsTop(page)).toHaveText("1");
    await leaders(page).locator("ol a").first().click();
    await expect(page).toHaveURL(/\/players\//);
    await page.goBack();
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect(nameButton(page, OLD)).toHaveAttribute("aria-pressed", "true");
    await expect(goalsTop(page)).toHaveText("1");
  });

  test("Back brings back the tab the reader chose", async ({ page }) => {
    await open(page, await TWO_NAMES());
    const cup = leaders(page).getByRole("tab", { name: "גביע" });
    await cup.click();
    // The cup's top scorer of all names has 2 goals (the sample's club, above).
    await expect(goalsTop(page)).toHaveText("2");
    await leaders(page).locator("ol:visible a").first().click();
    await expect(page).toHaveURL(/\/players\//);
    await page.goBack();
    await ready(page);
    await expect(cup).toHaveAttribute("aria-selected", "true");
    await expect(goalsTop(page)).toHaveText("2");
  });
});

// The full list (T97): the sample's club of football 23940 has 33 players of one appearance, so
// the page sends 30 rows and the card asks the rest when it is opened.
test.describe("a long list is asked for on the press", () => {
  const LIST = /\/api\/sports\/football\/opponents\/\d+\/leaders\/all\/appearances/;
  const LOADING = "טוענים את כל השחקנים…";
  const FAILED = "הרשימה המלאה לא נטענה";

  /** The page of the club, its card of appearances, and the requests of the list. */
  async function longList(page: Page) {
    const asked: string[] = [];
    const players: string[] = []; // the player pages asked for, from the start
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.includes("/leaders/")) asked.push(request.url());
      if (pathname.startsWith("/players/")) players.push(pathname);
    });
    await open(page, await opponentPath("football", 23940));
    const card = leaders(page)
      .locator("h3:visible", { hasText: "הופעות" })
      .first()
      .locator("xpath=../..");
    return {
      asked,
      players,
      card,
      rows: card.locator("ol > li"),
      button: card.getByRole("button", { name: /^הצג/ }),
      status: card.getByRole("status"),
    };
  }

  test("thirty rows at once, then everyone, from one request", async ({ page }) => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await page.route(LIST, async (route) => {
      await held;
      await route.continue();
    });
    const { asked, players, card, rows, button, status } = await longList(page);
    await expect(rows).toHaveCount(7);
    expect(asked).toEqual([]);
    await button.click();
    await expect(rows).toHaveCount(30);
    await expect(status).toHaveText(LOADING);
    // Fast presses while it is on the way: no second request
    await button.click();
    await expect(rows).toHaveCount(7);
    await button.click();
    await button.click();
    await button.click();
    answer();
    await expect(rows).toHaveCount(33);
    await expect(status).toHaveText("");
    await expect(button).toBeFocused();
    await expect(card.getByRole("region", { name: "הופעות" })).toBeVisible();
    expect(asked).toHaveLength(1);
    await button.click();
    await button.click();
    await expect(rows).toHaveCount(33);
    expect(asked).toHaveLength(1);
    expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
    // Scrolling the box asks for no player's page (`prefetch={false}` past the first rows). Only a
    // production build prefetches, as CI's is.
    await card.getByRole("region").evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await expect(rows.last()).toBeInViewport();
    await frames(page);
    const late = await rows
      .locator("a")
      .evaluateAll((links) => links.slice(7).map((link) => link.getAttribute("href")));
    expect(late).toHaveLength(26);
    expect(players.filter((path) => late.includes(path))).toEqual([]);
  });

  test("closed while loading, the card stays closed", async ({ page }) => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await page.route(LIST, async (route) => {
      await held;
      await route.continue();
    });
    const { asked, rows, button, status } = await longList(page);
    await button.click();
    await expect(status).toHaveText(LOADING);
    await button.click();
    const done = page.waitForResponse(LIST);
    answer();
    await (await done).finished(); // the whole answer is in the page
    await frames(page);
    await expect(status).toHaveText("");
    await expect(rows).toHaveCount(7);
    await expect(button).toHaveText("הצג הכל");
    await button.click();
    await expect(rows).toHaveCount(33);
    expect(asked).toHaveLength(1);
  });

  for (const [how, fail] of [
    ["the API fails", { status: 500, body: "boom" }],
    ["there is no network", null],
  ] as const) {
    test(`${how}: the thirty rows stay, and 'נסו שוב' asks again`, async ({ page }) => {
      let broken = true;
      await page.route(LIST, async (route) => {
        if (!broken) await route.continue();
        else if (fail === null) await route.abort("internetdisconnected");
        else await route.fulfill(fail);
      });
      const { asked, card, rows, button, status } = await longList(page);
      await button.click();
      await expect(status).toContainText(FAILED);
      await expect(rows).toHaveCount(30);
      broken = false;
      const retry = card.getByRole("button", { name: "נסו שוב" });
      expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await retry.click();
      await expect(rows).toHaveCount(33);
      await expect(button).toBeFocused();
      await expect(status).toHaveText("");
      expect(asked).toHaveLength(2);
    });
  }

  test("Back brings the rows and the place in the box, with no request", async ({ page }) => {
    const { asked, card, rows, button } = await longList(page);
    await button.click();
    await expect(rows).toHaveCount(33);
    const box = card.getByRole("region", { name: "הופעות" });
    await box.evaluate((element) => element.scrollTo(0, 500));
    await frames(page); // the place is kept at the next frame
    await rows.nth(14).locator("a").click();
    await expect(page).toHaveURL(/\/players\//);
    await page.goBack();
    await ready(page);
    await expect(rows).toHaveCount(33);
    await expect.poll(() => box.evaluate((element) => element.scrollTop)).toBeGreaterThan(400);
    expect(asked).toHaveLength(1);
  });
});

for (const width of [320, 390, 768, 1280]) {
  test.describe(`the collectible tiles at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("are two by two under 48rem and four in a row above, each saying its name and its number or '(בקרוב)' inside its tile", async ({
      page,
    }) => {
      await open(page, await ONE_NAME());
      const tiles = page.locator("section:has(#opponent-collect) li");
      await expect(tiles).toHaveCount(4);
      const tops = new Set<number>();
      for (let i = 0; i < 4; i++) {
        const tile = tiles.nth(i);
        const outer = await tile.boundingBox();
        tops.add(Math.round(outer?.y ?? 0));
        const textBox = (selector: string) =>
          tile
            .locator(selector)
            .first()
            .evaluate((el) => {
              const range = document.createRange(); // the text itself, not its block
              range.selectNodeContents(el.firstElementChild ?? el); // the number, not its hidden word
              const { x, y, width, height } = range.getBoundingClientRect();
              return { x, y, width, height };
            });
        // A number's text box is its font's em box, taller than its digits (line-height 0.86):
        // its lower part holds the room of a descender digits never use, so it may pass the edge.
        for (const [box, slack] of [
          [await textBox("span:nth-of-type(2)"), 0],
          [await textBox(":scope > * > span:last-child"), 0.2],
        ] as const) {
          expect(box?.x).toBeGreaterThanOrEqual((outer?.x ?? 0) - 0.5);
          expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(
            (outer?.x ?? 0) + (outer?.width ?? 0) + 0.5,
          );
          expect((box?.y ?? 0) + (box?.height ?? 0) * (1 - slack)).toBeLessThanOrEqual(
            (outer?.y ?? 0) + (outer?.height ?? 0) + 0.5,
          );
        }
      }
      expect(tops.size).toBe(width < 768 ? 2 : 1);
      // Sample club 205 (the one-name club): a poster, a ticket and a programme, no scarf.
      const said = await tiles.evaluateAll((items) =>
        items.map((item) =>
          [...item.querySelectorAll(":scope > * > span:not([aria-hidden])")]
            .map((span) => span.textContent)
            .join(" ")
            .replace(/\s+/g, " ")
            .trim(),
        ),
      );
      expect(said).toEqual([
        "כרזות משחק 1 פריט",
        "כרטיסי משחק 1 פריט",
        "תוכניות משחק 1 פריט",
        "צעיפי משחק (בקרוב)",
      ]);
      await expect(page.locator("section:has(#opponent-collect)").first()).toContainText(
        "3 פריטים",
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    });
  });
}
