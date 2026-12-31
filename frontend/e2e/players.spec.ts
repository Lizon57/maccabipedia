import { expect, type Locator, type Page, test } from "@playwright/test";
import { paths, SAMPLE } from "./sample";
import { onScreen, open, PHONE, ready, screenOptions } from "./sound";

// The players portal on the sample (`backend/tests/sample.py`). The squad lists: football שוער,
// חדש (a profile, no game), חלוץ, ספסל and ידידותי (no official game) and אין כזה (nobody);
// basketball שחקן 2 (no number), אפס (number 0), שחקן 1, אין כזה; volleyball א א, ג ג (no game),
// אין כזה. A name with no official game has a card and no link.
const squadCards = (page: Page) => page.locator("section[aria-labelledby='squad-heading'] li");
const list = (page: Page) => page.getByRole("list", { name: "כל השחקנים" });
const rows = (page: Page) => list(page).getByRole("listitem");
const names = (page: Page) => list(page).locator("strong");
const tabs = (page: Page) => page.getByRole("navigation", { name: "תצוגות השחקנים" });
const branches = (page: Page) => page.getByRole("navigation", { name: "ענף" });
const searchBox = (page: Page) => page.getByRole("searchbox", { name: "חיפוש לפי שם" });
const panel = (page: Page) => page.locator("#filter-panel");
const option = (page: Page, name: RegExp) => panel(page).getByRole("link", { name });
const order = (page: Page) => page.getByRole("button", { name: /^סדר:/ });
const orderBy = async (page: Page, name: string) => {
  await order(page).click();
  await page.getByRole("dialog", { name: "סדר" }).getByRole("link", { name }).click();
};
/** How many of the items stand in the first one's row. */
const inFirstRow = async (items: Locator) => {
  const tops = await items.evaluateAll((each) =>
    each.map((one) => one.getBoundingClientRect().top),
  );
  return tops.filter((top) => top === tops[0]).length;
};

test.describe("the current squad", () => {
  test("holds every name of each list, by position, and links only who has a page", async ({
    page,
  }) => {
    await open(page, "/players");
    await expect(page.getByRole("heading", { level: 1, name: "שחקנים" })).toBeVisible();
    await expect(page.locator("#site-nav [aria-current]")).toContainText("שחקנים וצוות");
    await expect(squadCards(page).locator("strong")).toHaveText([
      "שוער",
      "חדש",
      "חלוץ",
      "ספסל",
      "ידידותי",
      "אין כזה",
    ]);
    await expect(page.locator("section[aria-labelledby='squad-heading'] h3")).toHaveText([
      "שוערים",
      "הגנה",
      "התקפה",
      "ללא עמדה",
    ]);
    await expect(squadCards(page).locator("a strong")).toHaveText(["שוער", "חלוץ"]);
    // the legend names only the icons on screen, and the coach stands beside it
    const section = page.locator("section[aria-labelledby='squad-heading']");
    await expect(section).toContainText("שחקן בית");
    await expect(section).toContainText("מתאזרח");
    await expect(section).not.toContainText("שחקן זר");
    await expect(section).toContainText("מאמן:");
    await squadCards(page).getByRole("link").first().click();
    await expect(page).toHaveURL(/\/players\/\d+$/);
  });

  test("shows 0 as a number and a dash for none, in the other branches", async ({ page }) => {
    await open(page, "/players?sport=basketball");
    await expect(squadCards(page)).toHaveCount(4);
    // A tile's spans: the photo, what is said of him and, only when we know it, the number.
    const spansOf = (name: string) =>
      squadCards(page).filter({ hasText: name }).locator("> * > span");
    await expect(spansOf("אפס")).toHaveCount(3);
    await expect(spansOf("אפס").last()).toHaveText("0");
    await expect(spansOf("שחקן 2")).toHaveCount(2);
    // No photo in the sample: every tile has the silhouette.
    await expect(squadCards(page).locator("> * > span:first-child > svg")).toHaveCount(4);
    await open(page, "/players?sport=volleyball");
    await expect(squadCards(page).locator("strong")).toHaveText(["א א", "ג ג", "אין כזה"]);
    await expect(squadCards(page).locator("a strong")).toHaveText(["א א"]);
  });
});

test.describe("the branches and the tabs", () => {
  test("are links: a branch keeps the tab, drops the filters, and Back undoes it", async ({
    page,
  }) => {
    await open(page, "/players");
    await tabs(page).getByRole("link", { name: "כל השחקנים" }).click();
    await expect(page).toHaveURL(/\/players\?tab=all$/);
    await orderBy(page, "שם (א-ת)");
    await expect(page).toHaveURL(/sort=name/);
    await branches(page).getByRole("link", { name: "כדורסל" }).click();
    await expect(page).toHaveURL(/\/players\?sport=basketball&tab=all$/);
    await expect(order(page)).toHaveText("סדר: הכי הרבה משחקים");
    await expect(branches(page).locator("[aria-current]")).toHaveText("כדורסל");
    await expect(tabs(page).locator("[aria-current]")).toHaveText("כל השחקנים");
    await page.goBack();
    await expect(page).toHaveURL(/sort=name/);
    await expect(order(page)).toHaveText("סדר: שם (א-ת)");
    await expect(branches(page).locator("[aria-current]")).toHaveText("כדורגל");
  });

  test("an unknown branch or tab opens the default", async ({ page }) => {
    expect(await open(page, "/players?sport=handball&tab=coaches")).toBe(200);
    await expect(branches(page).locator("[aria-current]")).toHaveText("כדורגל");
    await expect(tabs(page).locator("[aria-current]")).toHaveText("הסגל הנוכחי");
  });

  test("the menu and a player's breadcrumb open the branch", async ({ page }) => {
    await open(page, "/players");
    // the name and the football ball lead to the same page
    await expect(page.locator("#site-nav a[href='/players']")).toHaveCount(2);
    for (const sport of ["basketball", "volleyball"]) {
      await expect(page.locator(`#site-nav a[href='/players?sport=${sport}']`)).toHaveCount(1);
    }
    await open(page, await SAMPLE.striker());
    await expect(
      page.getByRole("navigation", { name: "נתיב ניווט" }).getByRole("link", {
        name: "כל השחקנים",
      }),
    ).toHaveAttribute("href", "/players?tab=all");
  });
});

test.describe("the leaders", () => {
  const shown = (page: Page) => page.getByRole("tabpanel");
  const kind = (page: Page, name: string) =>
    page.getByRole("tablist", { name: "מסגרות השיאנים" }).getByRole("tab", { name });
  const leaders = (page: Page, title: string) =>
    shown(page).locator("h3", { hasText: title }).locator("../..");

  // The block is the season's and the opponent's (`leaders.spec.ts`): here only what the portal
  // fills it with.
  test("a tab changes every card, a press brings all the players, and Back keeps both", async ({
    page,
  }) => {
    await open(page, "/players?tab=leaders");
    await expect(shown(page).locator("h3")).toHaveText(["שערים", "הופעות", "צהובים"]);
    // nobody assisted in the sample
    await expect(shown(page)).toContainText("במסגרת הזו אין נתונים על בישולים.");
    const list = leaders(page, "הופעות").locator("ol > li");
    await expect(list).toHaveCount(7);
    await expect(leaders(page, "הופעות")).toContainText("37 שחקנים");
    await kind(page, "ליגה").click();
    await expect(list).toHaveCount(4);
    await kind(page, "רשמיים").click();
    await leaders(page, "הופעות")
      .getByRole("button", { name: /הצג הכל/ })
      .click();
    await expect(list).toHaveCount(37);
    await list.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/players\/\d+$/);
    await page.goBack();
    await ready(page);
    await expect(list).toHaveCount(37);
    // another branch starts at "all", whatever was open here
    await kind(page, "ליגה").click();
    await branches(page).getByRole("link", { name: "כדורסל" }).click();
    await expect(page).toHaveURL(/sport=basketball/);
    await expect(kind(page, "רשמיים")).toHaveAttribute("aria-selected", "true");
  });

  test("on a phone the cards are one row to swipe", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, "/players?tab=leaders");
    const tops = await shown(page)
      .locator("ul > li")
      .evaluateAll((cards) => cards.map((each) => each.getBoundingClientRect().top));
    expect(tops.length).toBeGreaterThan(1);
    expect(new Set(tops).size).toBe(1);
  });

  test("says what a star means only while one is on screen", async ({ page }) => {
    const note = page.getByText("בחלק מהמשחקים הנתון חסר").filter({ visible: true });
    await open(page, "/players?tab=leaders");
    // the forward's goals miss some games
    await expect(leaders(page, "שערים").locator("ol > li").first()).toContainText("*");
    await expect(note).toHaveCount(1);
    // volleyball: points of א א are partial on "all", nothing is in the league
    await open(page, "/players?sport=volleyball&tab=leaders");
    await expect(note).toHaveCount(1);
    await kind(page, "ליגה").click();
    await expect(note).toHaveCount(0);
  });
});

test.describe("all the players", () => {
  test("search, lists, the address and Back work together", async ({ page }) => {
    await open(page, "/players?tab=all");
    await expect(rows(page)).toHaveCount(37);
    await expect(page.getByText("מוצגים 37 מתוך 37")).toBeVisible();
    await option(page, /^שוער/).click();
    await expect(names(page)).toHaveText(["שוער"]);
    await page.goBack();
    await expect(rows(page)).toHaveCount(37);
    await expect(option(page, /^שוער/)).not.toHaveAttribute("aria-current", "true");
    await option(page, /^1940/).click();
    await expect(names(page)).toHaveText(["ותיק א", "ותיק ב"]);
    await searchBox(page).fill("ותיק ב");
    await expect(page).toHaveURL(/q=.*decade=1940/);
    await expect(names(page)).toHaveText(["ותיק ב"]);
    await page.reload();
    await ready(page);
    await expect(searchBox(page)).toHaveValue("ותיק ב");
    await expect(option(page, /^1940/)).toHaveAttribute("aria-current", "true");
    await expect(names(page)).toHaveText(["ותיק ב"]);
  });

  test("an empty result says so; an unknown value is ignored, not a 404", async ({ page }) => {
    await open(page, "/players?tab=all&q=zzz");
    await expect(page.locator("#results")).toContainText("לא נמצאו שחקנים");
    await expect(rows(page)).toHaveCount(0);
    expect(await open(page, "/players?tab=all&position=coach&sort=height")).toBe(200);
    await expect(rows(page).first()).toBeVisible();
    await expect(panel(page).locator("[aria-current]")).toHaveCount(0);
    await expect(order(page)).toHaveText("סדר: הכי הרבה משחקים");
  });

  test("Enter brings the results into view", async ({ page }) => {
    // Shorter than a phone, so the results start under the fold.
    await page.setViewportSize({ width: PHONE.width, height: 700 });
    await open(page, "/players?tab=all");
    // The bar keeps the branch's total; the line under it counts what is left.
    const bar = page.getByRole("heading", { level: 2, name: /כל השחקנים/ }).locator("..");
    const total = await bar.innerText();
    await searchBox(page).fill("ותיק");
    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator("#results").getByRole("status")).toHaveText("2 שחקנים");
    await expect(bar).toHaveText(total, { useInnerText: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await searchBox(page).press("Enter");
    await expect(page.locator("#results")).toBeInViewport();
  });

  test("is a tile a player, one a row on a phone and three beside the filters", async ({
    browser,
  }) => {
    for (const [width, across] of [
      [390, 1],
      [768, 2],
      [1280, 3],
    ] as const) {
      const { page, close } = await onScreen(browser, width);
      await open(page, "/players?tab=all");
      await expect(page.getByRole("list", { name: "כל השחקנים" })).toBeVisible();
      expect(await inFirstRow(rows(page)), `at ${width}`).toBe(across);
      expect((await rows(page).first().getByRole("link").boundingBox())?.height).toBeGreaterThan(
        44,
      );
      await close();
    }
  });

  test("the squad is two tiles a row on a phone and four on a desktop", async ({ browser }) => {
    for (const [width, across] of [
      [320, 2],
      [1280, 4],
    ] as const) {
      const { page, close } = await onScreen(browser, width);
      await open(page, "/players?sport=basketball");
      // the sample's largest position has one tile or more: count the columns of its grid
      const columns = await page
        .locator("section[aria-labelledby='squad-heading'] ul")
        .first()
        .evaluate((list) => getComputedStyle(list).gridTemplateColumns.split(" ").length);
      expect(columns, `at ${width}`).toBe(across);
      await close();
    }
  });
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("the tabs and the filters are links, and a button sends the search", async ({ page }) => {
    await page.goto("/players?sport=volleyball");
    await tabs(page).getByRole("link", { name: "כל השחקנים" }).click();
    await expect(page).toHaveURL(/sport=volleyball&tab=all/);
    await searchBox(page).fill("עולה");
    await page.locator("#results").getByRole("button", { name: "חיפוש", exact: true }).click();
    await expect(page).toHaveURL(/sport=volleyball&tab=all&q=/);
    await expect(names(page)).toHaveText(["עולה"]);
  });
});

test.describe("the banner", () => {
  const BANNER = "section[aria-label='באנר השחקנים']";
  const heading = (page: Page) => page.locator(`${BANNER} [role=group]:not([inert]) p`).first();
  test.use(screenOptions(390));

  test("has five slides, and a finger swipe turns them and stops them", async ({ page }) => {
    await open(page, "/players");
    await expect(page.locator(`${BANNER} [role=group]`)).toHaveCount(5);
    await expect(heading(page)).toHaveText("קבוצת 2024/25");
    await expect(page.locator(`${BANNER} [role=group]:not([inert]) a`)).toHaveAttribute(
      "href",
      paths.season("football", "2024-25"),
    );
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (from: number, to: number) => {
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x === undefined ? [] : [{ x, y: 160 }],
        });
      await touch("touchStart", from);
      await touch("touchMove", to);
      await touch("touchEnd");
    };
    await swipe(80, 260);
    await expect(heading(page)).toHaveText("הדאבל של 1976/77");
    await expect(page.getByRole("button", { name: "החלפה אוטומטית" })).toBeVisible();
    await swipe(260, 80);
    await expect(heading(page)).toHaveText("קבוצת 2024/25");
  });
});

// Each tab's sound and axe checks are `pages.spec.ts`'s; this rule is the tabs' own.
test("the tabs are 44px high at every width", async ({ page }) => {
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "/players");
    for (const link of await tabs(page).getByRole("link").all()) {
      expect((await link.boundingBox())?.height, `at ${width}`).toBeGreaterThanOrEqual(44);
    }
  }
});
