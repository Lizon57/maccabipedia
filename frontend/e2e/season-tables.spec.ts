// The season tables (T78) on the sample: football 1976/77 (one league table, Maccabi 7th of 14),
// basketball 1976/77 (three tables, Maccabi last of 10 in the league) and basketball 2025/26 (the
// Euroleague, Maccabi 12th of 18). Closed, a table shows seven rows; "הצג הכל" shows it whole (T96).
// tests/sample_tables.py has the numbers worked out by hand.
import { expect, type Page, test } from "@playwright/test";
import { axeViolations, open, UNBUILT_ENTRIES } from "./sound";

const FOOTBALL = "/football/seasons/1976-77";
const BASKETBALL = "/basketball/seasons/1976-77";
const EUROLEAGUE = "/basketball/seasons/2025-26";
const SECTION = 'section[aria-labelledby="tables-heading"]';
/** The rows of the table showing now: the places and the headings among them. */
const shown = (page: Page) => page.locator(`${SECTION} table:visible tbody tr`);
const tab = (page: Page, name: string) =>
  page.getByRole("tablist", { name: "בחירת טבלה" }).getByRole("tab", { name });
const sidewaysOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("the season tables", () => {
  test("a single table has no tabs and shows seven rows round Maccabi @smoke", async ({ page }) => {
    await open(page, FOOTBALL);
    await expect(page.locator(`${SECTION} h2`)).toHaveText("טבלאות");
    await expect(page.getByRole("tablist", { name: "בחירת טבלה" })).toHaveCount(0);
    const table = page.locator(`${SECTION} table`);
    await expect(table).toHaveCount(1);
    // Seven rows (3 above and 3 below), and the headings among them, then the button for the rest.
    await expect(table.locator("tbody th[scope='row']")).toHaveCount(7);
    await expect(page.getByRole("button", { name: "הצג הכל, ליגה לאומית" })).toBeVisible();
    await expect(table.locator("tbody tr").filter({ hasText: "מכבי תל אביב" })).toHaveCount(1);
    // The strip: the stage and the pill.
    await expect(page.locator(`${SECTION} thead`)).toContainText("טבלת הליגה");
    await expect(page.locator(`${SECTION} thead`)).toContainText("מקום 7 מתוך 14");
  });

  test("Maccabi's row is pale yellow and bold, the others plain", async ({ page }) => {
    await open(page, FOOTBALL);
    const own = page.locator(`${SECTION} tbody tr`).filter({ hasText: "מכבי תל אביב" });
    const other = page
      .locator(`${SECTION} tbody tr`)
      .filter({ has: page.locator("th[scope=row]") })
      .first();
    const look = (row: typeof own) =>
      row
        .locator("td")
        .last()
        .evaluate((cell) => {
          const style = getComputedStyle(cell);
          return { background: style.backgroundColor, weight: Number(style.fontWeight) };
        });
    const mine = await look(own);
    const theirs = await look(other);
    expect(mine.weight).toBeGreaterThanOrEqual(700);
    expect(mine.background).not.toBe(theirs.background);
  });

  test("there are tabs for several tables, league first, and a tab changes the table", async ({
    page,
  }) => {
    await open(page, BASKETBALL);
    const tabs = page.getByRole("tablist", { name: "בחירת טבלה" }).getByRole("tab");
    await expect(tabs).toHaveText(["הליגה הלאומית", "גביע אירופה לאלופות", "בית הגמר"]);
    await expect(tab(page, "הליגה הלאומית")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(`${SECTION} table:visible thead`)).toContainText("מקום 10 מתוך 10");
    await tab(page, "בית הגמר").click();
    await expect(page.locator(`${SECTION} table:visible thead`)).toContainText("בית הגמר");
    await expect(page.locator(`${SECTION} table:visible thead`)).toContainText("מקום 1 מתוך 6");
    // A table of seven or fewer is whole, with nothing to open
    await expect(page.locator(`${SECTION} table:visible tbody th[scope=row]`)).toHaveCount(6);
    await expect(page.locator(`${SECTION} button:visible`, { hasText: "הצג" })).toHaveCount(0);
  });

  test("the league's last seven rows end at Maccabi, with a red line above the last two that a screen reader is told as 'ירדו ליגה'", async ({
    page,
  }) => {
    await open(page, BASKETBALL);
    await expect(page.locator(`${SECTION} table:visible tbody th[scope=row]`)).toHaveCount(7);
    await expect(shown(page).last().locator("th")).toContainText("מכבי תל אביב");
    const line = page.locator(`${SECTION} table:visible th[scope=rowgroup]`, {
      hasText: "ירדו ליגה",
    });
    await expect(line).toHaveCSS("border-top-width", "2px");
    expect((await line.boundingBox())?.height).toBe(2);
    await expect(page.locator(`${SECTION} table:visible tbody`).last().locator("tr")).toHaveCount(
      3,
    );
  });

  test("a Euroleague table in the middle starts with the heading of its group", async ({
    page,
  }) => {
    await open(page, EUROLEAGUE);
    const table = page.locator(`${SECTION} table`);
    await expect(table.locator("tbody th[scope=row]")).toHaveCount(7);
    const first = table.locator("tbody tr").first();
    await expect(first.locator("th[scope=rowgroup]")).toBeVisible();
    await expect(table.locator("thead")).toContainText("מתוך 18");
  });

  test("'הצג הכל' shows the whole table with its headings, 'הצג פחות' the same seven rows", async ({
    page,
  }) => {
    await open(page, FOOTBALL);
    const rows = page.locator(`${SECTION} table tbody th[scope=row]`);
    const headings = page.locator(`${SECTION} table tbody th[scope=rowgroup]`);
    const closed = await rows.allTextContents();
    // Closed: the two playoffs. Open: also the test game and the two going down.
    await expect(headings).toHaveCount(2);
    const button = page.locator(`${SECTION} button`, { hasText: "הצג" });
    await button.click();
    await expect(rows).toHaveCount(14);
    await expect(headings).toHaveText([
      "פלייאוף עליון",
      "פלייאוף תחתון",
      "למשחקי מבחן",
      "ירדו ליגה",
    ]);
    await expect(shown(page).first().locator("th")).toHaveText("פלייאוף עליון");
    await expect(button).toHaveText("הצג פחות");
    await expect(button).toBeFocused();
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    // Above the notes, under the rows
    const notes = await page.getByRole("list", { name: "הערות לטבלה" }).boundingBox();
    const under = await page.locator(`${SECTION} table`).boundingBox();
    const at = await button.boundingBox();
    expect(at?.y ?? 0).toBeGreaterThan((under?.y ?? 0) + (under?.height ?? 0) - 1);
    expect(at?.y ?? 0).toBeLessThan(notes?.y ?? 0);
    expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
    await page.keyboard.press("Enter");
    await expect(button).toHaveText("הצג הכל");
    await expect(button).toBeFocused();
    await expect(button).toBeInViewport();
    expect(await rows.allTextContents()).toEqual(closed);
    await expect(headings).toHaveCount(2);
  });

  test("no column moves when the whole table opens", async ({ page }) => {
    const heads = () =>
      page.locator(`${SECTION} table thead tr:last-child th`).evaluateAll((all) =>
        all.map((head) => {
          const { left, width } = head.getBoundingClientRect();
          return [Math.round(left), Math.round(width)];
        }),
      );
    for (const width of [390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, FOOTBALL);
      const closed = await heads();
      await page.locator(`${SECTION} button`, { hasText: "הצג הכל" }).click();
      await expect(page.locator(`${SECTION} table tbody th[scope=row]`)).toHaveCount(14);
      expect(await heads(), `at ${width}`).toEqual(closed);
    }
  });

  test("each table is opened by itself, and Back keeps it open", async ({ page }) => {
    await open(page, BASKETBALL);
    const rows = page.locator(`${SECTION} table:visible tbody th[scope=row]`);
    const button = page.locator(`${SECTION} button:visible`, { hasText: "הצג" });
    await button.click();
    await expect(rows).toHaveCount(10);
    await tab(page, "גביע אירופה לאלופות").click();
    await expect(rows).toHaveCount(4);
    await tab(page, "הליגה הלאומית").click();
    await expect(rows).toHaveCount(10);
    await page.locator("main a[href^='/basketball/seasons/']").first().click();
    await expect(page).not.toHaveURL(new RegExp(`${BASKETBALL}$`));
    await page.goBack();
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect(rows).toHaveCount(10);
    await expect(button).toHaveText("הצג פחות");
  });

  test("the notes stand under the table", async ({ page }) => {
    await open(page, FOOTBALL);
    const notes = page.getByRole("list", { name: "הערות לטבלה" });
    await expect(notes.locator("li")).not.toHaveCount(0);
    const tableBox = await page.locator(`${SECTION} table`).boundingBox();
    const notesBox = await notes.boundingBox();
    expect(notesBox?.y ?? 0).toBeGreaterThan((tableBox?.y ?? 0) + (tableBox?.height ?? 0) - 1);
  });

  test("a club we met links to its page and the others are plain text", async ({ page }) => {
    await open(page, FOOTBALL);
    const rowOf = (name: string) =>
      page
        .locator(`${SECTION} tbody tr`)
        .filter({ has: page.locator("th[scope=row]", { hasText: new RegExp(`^${name}$`) }) });
    // Sample 1976/77: there is a game against מכבי חיפה, none against הפועל חיפה.
    await expect(rowOf("הפועל חיפה")).toHaveCount(1);
    await expect(rowOf("הפועל חיפה").locator("a")).toHaveCount(0);
    await expect(rowOf("מכבי תל אביב").locator("a")).toHaveCount(0);
    const link = rowOf("מכבי חיפה").locator("th a");
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(/\/football\/opponents\/\d+/);
    await page.goBack();
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect(page.locator(`${SECTION} table`)).toBeVisible();
  });

  test("Back keeps the open tab", async ({ page }) => {
    await open(page, BASKETBALL);
    await tab(page, "גביע אירופה לאלופות").click();
    await page.locator("main a[href^='/basketball/seasons/']").first().click();
    await expect(page).not.toHaveURL(new RegExp(`${BASKETBALL}$`));
    await page.goBack();
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect(tab(page, "גביע אירופה לאלופות")).toHaveAttribute("aria-selected", "true");
  });

  test("the section folds, with no count on the closed bar", async ({ page }) => {
    await open(page, FOOTBALL);
    const bar = page.locator(`${SECTION} [data-fold]`);
    await expect(bar).toHaveAttribute("aria-expanded", "true");
    await bar.click();
    await expect(bar).toHaveAttribute("aria-expanded", "false");
    await expect(bar).toHaveText("טבלאות");
  });

  test("the contents list has one entry for it, after the squad and before the games", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, BASKETBALL);
    const hrefs = await page
      .locator("nav a[href^='#']:visible")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(hrefs.filter((href) => href === "#tables-heading")).toHaveLength(1);
    expect(hrefs.indexOf("#squad-heading")).toBeGreaterThanOrEqual(0);
    expect(hrefs.indexOf("#tables-heading")).toBeGreaterThan(hrefs.indexOf("#squad-heading"));
    expect(hrefs.indexOf("#tables-heading")).toBeLessThan(hrefs.indexOf("#games-heading"));
    // One place, with nothing under it: the next entry after it is another part
    expect(hrefs[hrefs.indexOf("#tables-heading") + 1]).not.toMatch(/^#tables-/);
  });

  test("a larger browser font: each table fits its box, or its box scrolls", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Page.enable");
    await cdp.send("Page.setFontSizes", { fontSizes: { standard: 20, fixed: 16 } });
    for (const path of [FOOTBALL, BASKETBALL, EUROLEAGUE]) {
      await open(page, path);
      const tabs = page.getByRole("tablist", { name: "בחירת טבלה" }).getByRole("tab");
      const count = await tabs.count();
      for (let i = 0; i < Math.max(count, 1); i++) {
        if (count > 0) await tabs.nth(i).click();
        const fact = await page.locator(`${SECTION} table:visible`).evaluate((table) => {
          const box = table.parentElement as HTMLElement;
          return {
            wider: table.getBoundingClientRect().width > box.clientWidth + 1,
            scrolls:
              getComputedStyle(box).overflowX === "auto" && box.scrollWidth > box.clientWidth,
          };
        });
        expect(fact.wider ? fact.scrolls : true, `${path} tab ${i}`).toBe(true);
        expect(await sidewaysOverflow(page), `${path} tab ${i}`).toBe(0);
      }
    }
    await context.close();
  });

  test("the scroll hint is hidden in the server markup of a table that fits, so the table does not move when the page wakes (T77)", async ({
    browser,
  }) => {
    const hint = (page: Page) => page.locator(SECTION).getByText("אפשר לגלול את הטבלה הצידה");
    const top = (page: Page) =>
      page
        .locator(`${SECTION} table`)
        .evaluate((table) => Math.round(table.getBoundingClientRect().top + scrollY));
    for (const width of [360, 390, 412]) {
      const page = await (await browser.newContext({ viewport: { width, height: 844 } })).newPage();
      // The scripts are held back: the page as the server sent it, then woken.
      let wake = () => {};
      const held = new Promise<void>((resolve) => {
        wake = resolve;
      });
      await page.route(/\/_next\/static\/.*\.js/, async (route) => {
        await held;
        await route.continue();
      });
      await page.goto(FOOTBALL, { waitUntil: "domcontentloaded" });
      await expect(page.locator("html[data-hydrated]")).toHaveCount(0);
      await expect(hint(page), `server markup at ${width}`).toBeHidden();
      const before = await top(page);
      wake();
      await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
      await expect(hint(page), `woken at ${width}`).toBeHidden();
      expect(await top(page), `the table moved at ${width}`).toBe(before);
      await page.context().close();
    }
  });

  test("a larger browser font keeps the hint, which the rem rule hides only from 16rem", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 844 },
      isMobile: true,
      hasTouch: true,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Page.enable");
    await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } });
    await page.goto(FOOTBALL);
    await expect(page.locator(SECTION).getByText("אפשר לגלול את הטבלה הצידה")).toBeVisible();
    await context.close();
  });

  for (const width of [360, 390, 1280]) {
    test(`no sideways scroll, in every tab, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of [FOOTBALL, BASKETBALL, EUROLEAGUE]) {
        await open(page, path);
        const tabs = page.getByRole("tablist", { name: "בחירת טבלה" }).getByRole("tab");
        const count = await tabs.count();
        for (let i = 0; i < Math.max(count, 1); i++) {
          if (count > 0) await tabs.nth(i).click();
          expect(await sidewaysOverflow(page), `${path} tab ${i}`).toBe(0);
          const more = page.locator(`${SECTION} button:visible`, { hasText: "הצג הכל" });
          if ((await more.count()) > 0) {
            await more.click();
            expect(await sidewaysOverflow(page), `${path} tab ${i} open`).toBe(0);
          }
          for (const tab of await page.locator(`${SECTION} [role=tab]`).all()) {
            expect((await tab.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
          }
        }
      }
    });
  }

  test("the phone drops the ratio column and says the short words; from 48rem all", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await open(page, FOOTBALL);
    const heads = page.locator(`${SECTION} thead tr:nth-child(2) th`);
    // Place, team and six numbers: the ratio column is not drawn
    await expect(heads.locator("visible=true")).toHaveCount(8);
    await expect(page.locator(`${SECTION} thead`).getByText("שערים")).toBeHidden();
    await expect(page.locator(`${SECTION} thead`).getByText("מש׳")).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(
      page.locator(`${SECTION} thead`).getByText("שערים", { exact: true }),
    ).toBeVisible();
    await expect(
      page.locator(`${SECTION} thead`).getByText("משחקים", { exact: true }),
    ).toBeVisible();
  });

  test("an unknown number is a dash, read as 'לא ידוע'", async ({ page }) => {
    // Volleyball 1976/77: the last team has its name only, so all its cells are unknown.
    await open(page, "/volleyball/seasons/1976-77");
    const unknown = page.locator(`${SECTION} table td .sr-only`, { hasText: "לא ידוע" });
    expect(await unknown.count()).toBeGreaterThan(0);
    for (const cell of await unknown.all()) {
      const dash = cell.locator("xpath=preceding-sibling::span[@aria-hidden='true']");
      await expect(dash).toHaveText("–");
    }
  });

  test("the page passes axe, tab by tab", async ({ page }) => {
    await open(page, BASKETBALL);
    expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
    await tab(page, "בית הגמר").click();
    expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
  });

  test("with scripts off every table shows, one after another", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(BASKETBALL);
    await expect(page.locator(`${SECTION} table:visible`)).toHaveCount(3);
    await expect(page.locator(`${SECTION} button:visible`, { hasText: "הצג" })).toHaveCount(0);
    const league = page.locator(`${SECTION} table`).first();
    await expect(league.locator("tbody th[scope=row]")).toHaveCount(7);
    await context.close();
  });
});
