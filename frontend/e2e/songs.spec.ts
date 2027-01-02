import { expect, type Page, test } from "@playwright/test";
import { DESKTOP, frames, onScreen, open, PHONE, ready, sideways } from "./sound";

// The songs portal on the sample's 26 songs (`backend/tests/sample_songs.py`, counted by hand
// there): kinds 17 / 4 / 2 / 3, sports 23 / 2 / 1, season 1990/91 4 songs, 6 with none, the
// organisation of the first songs 4.
const ORG = "ארגון הדוגמה";
/** One of the box's two lists: the button that says what is chosen. */
const list = (page: Page, label: string) =>
  page.getByRole("button", { name: new RegExp(`^${label}:`) });
async function pick(page: Page, label: string, option: string): Promise<void> {
  await list(page, label).click();
  await page.getByRole("dialog", { name: label }).getByRole("link", { name: option }).click();
}
const cards = (page: Page) => page.locator("#results ul > li");
const found = (page: Page) => page.locator("#results-title");

test.describe("the portal", () => {
  test("shows the shelves when nothing is chosen, each card one link to a song", async ({
    page,
  }) => {
    await open(page, "/songs");
    await expect(page.getByRole("heading", { level: 1, name: "פורטל השירים" })).toBeAttached();
    for (const title of ["חדשים ביציע", "שירי יציע", "שירי שחקן", "שירי אליפות", "שירי אולפן"]) {
      await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
    }
    await expect(page.getByRole("link", { name: "כל השירים (17)" })).toBeVisible();
    // the newest season with at least five songs is 1976/77 (11 songs); 1990/91 has four
    await expect(page.getByRole("link", { name: "כל השירים (11)" })).toHaveAttribute(
      "href",
      /season=1976-77/,
    );
    const card = page.locator("main a[href^='/songs/']").first();
    await card.click();
    await expect(page).toHaveURL(/\/songs\/\d+$/);
    await expect(page.locator("#site-nav [aria-current]")).toContainText("אוהדים ותרבות");
  });

  test("the shelves have a table of contents; results have none, and the search keeps its focus", async ({
    page,
  }) => {
    await open(page, "/songs");
    const names = await page.locator("main h2").allInnerTexts();
    const list = page.getByRole("navigation", { name: "תוכן עניינים" });
    await expect(list.locator('a[href^="#shelf-"]:visible')).toHaveCount(names.length);
    const search = page.getByRole("searchbox", { name: "חיפוש שיר" });
    await search.focus();
    await page.keyboard.type("מכבי");
    await expect(page).toHaveURL(/#results$/);
    await expect(list).toHaveCount(0);
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("מכבי");
  });

  test("a kind chip filters, counts follow the other filters, a second press clears", async ({
    page,
  }) => {
    await open(page, "/songs");
    // inside the box: a card with no season also starts with its sport
    const box = page.getByRole("search", { name: "חיפוש וסינון" });
    const stands = box.getByRole("link", { name: /^יציע/ });
    await expect(stands).toContainText("17");
    await stands.click();
    await expect(page).toHaveURL(/kind=stands/);
    await expect(found(page)).toHaveText("17 שירים");
    await expect(stands).toHaveAttribute("aria-current", "true");
    // the sport chips follow the kind: 14 football, 2 basketball, 1 volleyball of the 17
    await expect(box.getByRole("link", { name: /^כדורסל/ })).toContainText("2");
    await expect(box.getByRole("link", { name: /^כדורעף/ })).toContainText("1");
    await box.getByRole("link", { name: /^כדורעף/ }).click();
    await expect(found(page)).toHaveText("שיר אחד");
    await box.getByRole("link", { name: /^כדורעף/ }).click();
    await expect(found(page)).toHaveText("17 שירים");
    await stands.click();
    await expect(page.locator("#results")).toHaveCount(0);
  });

  test("a chip at 0 cannot be pressed; the chosen one still clears", async ({ page }) => {
    await open(page, `/songs?q=${encodeURIComponent("אין שיר כזה")}&kind=stands`);
    const box = page.getByRole("search", { name: "חיפוש וסינון" });
    await expect(box).toContainText("כדורסל 0");
    await expect(box.getByRole("link", { name: /^כדורסל/ })).toHaveCount(0);
    await expect(box.getByRole("link", { name: /^שחקן/ })).toHaveCount(0);
    await box.getByRole("link", { name: /^יציע 0/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page).not.toHaveURL(/kind=/);
    // No longer a link, and the focus stays on it.
    await expect(box.locator(":focus")).toHaveText("יציע 0");
  });

  test("a list of one season or organisation does not say it on every tile; the others stay", async ({
    page,
  }) => {
    const badge = cards(page).getByText(ORG, { exact: true });
    const season = cards(page).getByText("1976/77", { exact: true });
    await open(page, "/songs?kind=stands");
    await expect(badge.first()).toBeVisible();
    await expect(season.first()).toBeVisible();
    // no badge names the branch (the owner, 2027-01-01)
    await expect(cards(page).getByText("כדורגל", { exact: true })).toHaveCount(0);

    await open(page, "/songs?season=1976-77");
    await expect(badge.first()).toBeVisible();
    await expect(season).toHaveCount(0);

    await open(page, `/songs?org=${encodeURIComponent(ORG)}`);
    await expect(season.first()).toBeVisible();
    await expect(badge).toHaveCount(0);
  });

  test("the lists, the search and the address work together, and Back undoes a choice", async ({
    page,
  }) => {
    await open(page, "/songs");
    await pick(page, "עונה", "1990/91");
    await expect(found(page)).toHaveText("4 שירים");
    await page.getByRole("link", { name: /^אליפות/ }).click();
    await expect(found(page)).toHaveText("שיר אחד");
    await page.goBack();
    await expect(found(page)).toHaveText("4 שירים");
    await expect(list(page, "עונה")).toContainText("1990/91");
    // typing replaces the address of this step and gives none of its own
    const box = page.getByRole("searchbox", { name: "חיפוש שיר" });
    await box.fill("רשימה 2");
    await expect(page).toHaveURL(/q=%D7%A8/);
    await expect(found(page)).toHaveText("שיר אחד");
    await page.goBack();
    await expect(page).toHaveURL(/\/songs$/);
    await expect(page.locator("#results")).toHaveCount(0);
    await expect(box).toHaveValue("");
    await pick(page, "ארגון", ORG);
    await expect(found(page)).toHaveText("4 שירים");
  });

  test("a list's sheet keeps a second click and the Tab key off the page under it", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    // the sheet stands in its place at once, so a row is measured where it is
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/songs?kind=stands#results");
    const sheet = page.getByRole("dialog", { name: "עונה" });
    // Tab past the last row: the sheet closes, rather than walk the links behind it
    await list(page, "עונה").click();
    // the list gives its chosen row the focus a moment after it opens: ours comes after that
    await expect(sheet.locator("a[aria-current]")).toBeFocused();
    await sheet.getByRole("link").last().focus();
    await page.keyboard.press("Tab");
    await expect(sheet).toBeHidden();
    // a double click on a row chooses it, and opens nothing that stood under the sheet
    await list(page, "עונה").click();
    // a season's row with a song's card under it
    const at = await sheet.locator("li a:not([aria-current])").evaluateAll((rows) =>
      rows
        .map((row) => row.getBoundingClientRect())
        // a quarter in: the middle of the page is the gap between two cards
        .map((box) => ({ x: box.x + box.width / 4, y: box.y + box.height / 2 }))
        .find(({ x, y }) =>
          document.elementsFromPoint(x, y).some((each) => each.matches("a[href^='/songs/']")),
        ),
    );
    if (at === undefined) throw new Error("no row stands over a card");
    const opened: string[] = [];
    page.on("request", (request) => {
      if (/\/songs\/\d+/.test(request.url())) opened.push(request.url());
    });
    await page.mouse.dblclick(at.x, at.y);
    await expect(page).toHaveURL(/season=/);
    await expect(sheet).toBeHidden();
    await expect(list(page, "עונה")).not.toContainText("כל העונות");
    expect(opened).toEqual([]);
    await expect(page).toHaveURL(/\/songs\?/);
  });

  test("choices made before the last answer arrives all count", async ({ page }) => {
    await open(page, "/songs");
    const box = page.getByRole("searchbox", { name: "חיפוש שיר" });
    // every answer of the page comes after a second
    await page.route(/_rsc=/, async (route) => {
      await new Promise((done) => setTimeout(done, 1000));
      await route.continue();
    });
    // typed text, then a list at once: both reach the address and the field keeps the text
    await box.fill("זמר דוגמה");
    await pick(page, "עונה", "1990/91");
    await expect(page).toHaveURL(/q=.*season=1990-91|season=1990-91.*q=/);
    await expect(box).toHaveValue("זמר דוגמה");
    // typed text sent, then erased while the answer is on its way: the list is the whole list
    await page.goto("/songs");
    await ready(page);
    const answered = page.waitForResponse(/q=/);
    await box.fill("זמר דוגמה");
    await page.waitForRequest(/q=/);
    await box.fill("");
    await answered;
    await expect(page).toHaveURL(/\/songs$/);
    await expect(page.getByRole("heading", { level: 2, name: "שירי יציע" })).toBeVisible();
    await expect(page.locator("#results")).toHaveCount(0);
    await expect(box).toHaveValue("");
    // a list, then a chip while the answer is on its way: neither is dropped
    await pick(page, "עונה", "1990/91");
    await page.getByRole("link", { name: /^אליפות/ }).click();
    await expect(page).toHaveURL(/kind=championship/);
    await expect(page).toHaveURL(/season=1990-91/);
    await expect(list(page, "עונה")).toContainText("1990/91");
    await expect(found(page)).toHaveText("שיר אחד");
  });

  test("the box follows the address again after a request that led back to it", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, "/songs");
    await page.route(/_rsc=/, async (route) => {
      await new Promise((done) => setTimeout(done, 1000));
      await route.continue();
    });
    const stands = page.getByRole("link", { name: /^יציע/ });
    const season = list(page, "עונה");
    // the chip twice, then the banner's link to the same list: the chip clears it at one press
    await stands.click();
    await stands.click();
    await page.getByRole("link", { name: "לשירי היציע" }).click();
    await expect(page).toHaveURL(/kind=stands/);
    await expect(stands).toHaveAttribute("aria-current", "true");
    await stands.click();
    await expect(page).toHaveURL(/\/songs$/);
    await expect(page.locator("#results")).toHaveCount(0);
    // the same, then a list: the kind stays in the address
    await stands.click();
    await stands.click();
    await page.getByRole("link", { name: "לשירי היציע" }).click();
    await expect(page).toHaveURL(/kind=stands/);
    await pick(page, "עונה", "1990/91");
    await expect(page).toHaveURL(/season=1990-91/);
    await expect(page).toHaveURL(/kind=stands/);
    // a list, then the menu's link while it loads: the shelves, the list empty, and it works again
    await pick(page, "עונה", "1976/77");
    // the link sits in a dropdown: a click event is the press
    await page.locator("#site-nav a[href='/songs']").dispatchEvent("click");
    await expect(page).toHaveURL(/\/songs$/);
    await expect(page.locator("#results")).toHaveCount(0);
    await expect(season).toContainText("כל העונות");
    await pick(page, "עונה", "1976/77");
    await expect(page).toHaveURL(/season=1976-77/);
    // Back while a list is still loading: the address and the box agree, and the list shows it
    await page.goto("/songs?kind=stands");
    await ready(page);
    await stands.click();
    await expect(page).toHaveURL(/\/songs$/);
    await pick(page, "עונה", "1990/91");
    await page.goBack();
    await expect(page).toHaveURL(/kind=stands/);
    await expect(stands).toHaveAttribute("aria-current", "true");
    await expect(season).toContainText("כל העונות");
    await expect(found(page)).toHaveText("17 שירים");
  });

  test("Enter brings the results into view, also once the typing has already shown them", async ({
    page,
  }) => {
    // Shorter than a phone, so the results start under the fold.
    await page.setViewportSize({ width: PHONE.width, height: 700 });
    await open(page, "/songs");
    const box = page.getByRole("searchbox", { name: "חיפוש שיר" });
    await box.fill("זמר דוגמה");
    await expect(found(page)).toHaveText("3 שירים");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator("#results")).not.toBeInViewport();
    await box.press("Enter");
    await expect(page.locator("#results")).toBeInViewport();
  });

  test("a copied address gives the same list, and the search ignores quotes", async ({ page }) => {
    await open(page, `/songs?org=${encodeURIComponent(ORG)}&kind=player#results`);
    await expect(found(page)).toHaveText("2 שירים");
    await expect(page.getByRole("searchbox", { name: "חיפוש שיר" })).toHaveValue("");
    await open(page, `/songs?q=${encodeURIComponent("זמר ״דוגמה״")}`);
    await expect(found(page)).toHaveText("3 שירים");
    await expect(cards(page)).toHaveCount(3);
  });

  test("shows twenty, then more at a press, and the focus goes to the first new card", async ({
    page,
  }) => {
    await open(page, "/songs?sport=football");
    await expect(found(page)).toHaveText("23 שירים");
    await expect(cards(page)).toHaveCount(20);
    await page.getByRole("link", { name: "עוד שירים (3)" }).click();
    await expect(cards(page)).toHaveCount(23);
    await expect(page.getByRole("link", { name: /עוד שירים/ })).toHaveCount(0);
    await expect(cards(page).nth(20).locator("h3")).toBeFocused();
  });

  test("an empty result says so, and clears; a bad value is ignored, not a 404", async ({
    page,
  }) => {
    await open(page, `/songs?q=${encodeURIComponent("אין שיר כזה")}`);
    await expect(page.getByRole("heading", { name: "לא מצאנו שיר כזה" })).toBeVisible();
    await page.getByRole("link", { name: "לכל השירים" }).click();
    await expect(page).toHaveURL(/\/songs$/);
    for (const bad of ["kind=nope", "sport=handball", "season=1800-01", "org=nobody"]) {
      expect(await open(page, `/songs?${bad}`), bad).toBe(200);
      await expect(page.locator("#results"), bad).toHaveCount(0);
    }
    await open(page, "/songs?kind=stands&kind=player");
    await expect(page.locator("#results")).toBeVisible();
  });

  test("a banner button opens its list with the results in view", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, "/songs");
    await page.getByRole("link", { name: "לשירי היציע" }).click();
    await expect(page).toHaveURL(/kind=stands#results$/);
    await expect(page.locator("#results")).toBeInViewport();
  });

  test("the menu and the song page lead to the lists", async ({ page }) => {
    await open(page, "/songs");
    await expect(page.locator("#site-nav a[href='/songs']")).toHaveCount(1);
    const first = page.locator("main a[href^='/songs/']").first();
    await first.click();
    await ready(page);
    const crumbs = page.getByRole("navigation", { name: "נתיב ניווט" });
    await expect(crumbs.getByRole("link", { name: "שירים" })).toHaveAttribute("href", "/songs");
    await crumbs.getByRole("link").nth(1).click();
    await expect(page).toHaveURL(/kind=/);
    await expect(page.locator("#results")).toBeInViewport();
  });
});

test.describe("the banner", () => {
  const slide = (page: Page) => page.locator("section[aria-label='באנר השירים'] [role=group]");

  test("moves by its controls from the keyboard and stops for good once one is used", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, "/songs");
    const current = page.locator("section[aria-label='באנר השירים'] [role=group]:not([inert])");
    await expect(current.locator("p").first()).toHaveText("אוסף השירים");
    const next = page.getByRole("button", { name: "הבאנר הבא" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(current.locator("p").first()).toHaveText("התקף געגועים?");
    await expect(current).toContainText("צילום");
    await page.keyboard.press("Enter");
    await expect(current.locator("p").first()).toHaveText("אגדות נרקמות בלילות");
    await page.getByRole("button", { name: "הבאנר הקודם" }).click();
    await expect(current.locator("p").first()).toHaveText("התקף געגועים?");
    // stopped: the pause button now offers to start
    await expect(page.getByRole("button", { name: "החלפה אוטומטית" })).toBeVisible();
    expect(await slide(page).count()).toBe(3);
    for (const control of await page.locator("section[aria-label='באנר השירים'] button").all()) {
      expect(((await control.boundingBox())?.height ?? 0) >= 44).toBe(true);
      expect(await control.getAttribute("aria-label")).toBeTruthy();
    }
  });

  test("a finger swipe turns the slides: to the right goes on, a short or upright one does not", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 390);
    await open(page, "/songs");
    const current = page.locator("section[aria-label='באנר השירים'] [role=group]:not([inert])");
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (dx: number, dy: number) => {
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number, y = 0) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x === undefined ? [] : [{ x, y }],
        });
      await touch("touchStart", 200, 160);
      await touch("touchMove", 200 + dx, 160 + dy);
      await touch("touchEnd");
    };
    await swipe(30, 0);
    await swipe(60, 120);
    await expect(current.locator("p").first()).toHaveText("אוסף השירים");
    await swipe(120, 10);
    await expect(current.locator("p").first()).toHaveText("התקף געגועים?");
    await swipe(-120, 10);
    await expect(current.locator("p").first()).toHaveText("אוסף השירים");
    await close();
  });

  test("moves by itself, waits under the mouse and with reduced motion starts stopped", async ({
    page,
  }) => {
    await page.clock.install();
    await open(page, "/songs");
    const current = page.locator("section[aria-label='באנר השירים'] [role=group]:not([inert])");
    await expect(page.getByRole("button", { name: "עצירת ההחלפה" })).toBeVisible();
    await page.clock.runFor(6100);
    await expect(current.locator("p").first()).toHaveText("התקף געגועים?");
    await page.getByRole("button", { name: "הבאנר הבא" }).hover();
    await page.clock.runFor(20000);
    await expect(current.locator("p").first()).toHaveText("התקף געגועים?");
    await page.getByRole("button", { name: "עצירת ההחלפה" }).click();
    await page.mouse.move(0, 0);
    await page.clock.runFor(20000);
    await expect(current.locator("p").first()).toHaveText("התקף געגועים?");
  });

  test("keeps waiting while a control has the focus, even after the mouse has passed", async ({
    page,
  }) => {
    await page.clock.install();
    await open(page, "/songs");
    const current = page.locator("section[aria-label='באנר השירים'] [role=group]:not([inert])");
    const first = await current.locator("p").first().textContent();
    const pause = page.getByRole("button", { name: "עצירת ההחלפה" });
    await pause.focus();
    await page.getByRole("button", { name: "הבאנר הבא" }).hover();
    await page.mouse.move(0, 0);
    await page.clock.runFor(20000);
    await expect(current.locator("p").first()).toHaveText(first ?? "");
    await expect(pause).toBeFocused();
  });

  test("reduced motion starts it stopped", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/songs");
    await expect(page.getByRole("button", { name: "החלפה אוטומטית" })).toBeVisible();
  });
});

// The sample's longest shelf: "חדשים ביציע", 10 songs (11 of 1976/77, one picture-less one cut).
const LONG = "חדשים ביציע";
const SHORT = "שירים עם משחק בכורה";
const rowOf = (page: Page, title: string) =>
  page.locator(`section[tabindex="0"][aria-label="${title}"]`);
const arrow = (page: Page, way: "הבאים" | "הקודמים", title = LONG) =>
  page.getByRole("button", { name: `${way}: ${title}` });
/** The tiles of a row whole inside its box, and the first one at its start edge. */
const inView = (row: ReturnType<typeof rowOf>) =>
  row.evaluate((region) => {
    const box = region.getBoundingClientRect();
    const tiles = [...region.querySelectorAll("li")].map((li) => li.getBoundingClientRect());
    const whole = tiles.flatMap((tile, at) =>
      tile.left >= box.left - 1 && tile.right <= box.right + 1 ? [at] : [],
    );
    return { whole, count: tiles.length };
  });

test.describe("the tile row", () => {
  test("shows five whole tiles at 1280, and the arrows move five at a time", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, "/songs");
    const row = rowOf(page, LONG);
    expect(await inView(row)).toEqual({ whole: [0, 1, 2, 3, 4], count: 10 });
    const next = arrow(page, "הבאים");
    const previous = arrow(page, "הקודמים");
    await expect(previous).toHaveAttribute("aria-disabled", "true");
    await expect(previous.locator("svg")).toHaveCSS("opacity", "0.4");
    await next.click();
    await expect(next).toHaveAttribute("aria-disabled", "true");
    expect((await inView(row)).whole).toEqual([5, 6, 7, 8, 9]);
    // at the end the arrow stays and keeps the focus
    await expect(next).toBeFocused();
    await expect(previous).toHaveAttribute("aria-disabled", "false");
    await previous.click();
    await expect(previous).toHaveAttribute("aria-disabled", "true");
    expect((await inView(row)).whole).toEqual([0, 1, 2, 3, 4]);
    // tab order: the arrows, the bar's own fold, then the row
    await previous.focus();
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("[data-fold]:focus")).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(row).toBeFocused();
  });

  test("the arrows sit in the title bar: none lies over a card or the link, the card's edge opens", async ({
    page,
  }) => {
    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, "/songs");
      await expect(arrow(page, "הבאים")).toBeVisible();
      const boxes = await page.evaluate((title) => {
        const bar = document
          .querySelector(`section[aria-label="${title}"]`)
          ?.parentElement?.closest("section");
        const rect = (element: Element) => element.getBoundingClientRect();
        const arrows = [...(bar?.querySelectorAll("button:not([data-fold])") ?? [])].map(rect);
        const link = [...(bar?.querySelectorAll("a") ?? [])].find((a) =>
          a.textContent?.includes("כל השירים"),
        );
        const cards = [...(bar?.querySelectorAll("li:has(h3)") ?? [])].map(rect);
        return { arrows, others: [...(link ? [rect(link)] : []), ...cards] };
      }, LONG);
      expect(boxes.arrows).toHaveLength(2);
      const meet = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const [one, two] = boxes.arrows;
      if (one === undefined || two === undefined) throw new Error("two arrows");
      expect(meet(one, two), `the arrows ${width}`).toBe(false);
      for (const other of boxes.others)
        expect(meet(one, other) || meet(two, other), `${width}`).toBe(false);
    }
    // the first card's start edge, at mid height, is the card
    const first = rowOf(page, LONG).locator("li").first();
    const box = await first.boundingBox();
    if (box === null) throw new Error("the first card has a box");
    await first.click({ position: { x: box.width - 3, y: box.height / 2 } });
    await expect(page).toHaveURL(/\/songs\/\d+$/);
  });

  test("on a phone the last tile stops at the page's gutter, not at the window's edge", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, "/songs");
    const bar = await page
      .getByRole("heading", { level: 2, name: LONG })
      .locator("..")
      .boundingBox();
    const tile = rowOf(page, LONG).locator("li").last();
    await tile.evaluate((element) => {
      const row = element.parentElement?.parentElement;
      row?.scrollTo({ left: -row.scrollWidth, behavior: "instant" });
    });
    // Within a pixel: the cards' width is a share of the row, so it may end between two pixels.
    await expect
      .poll(async () => Math.abs(((await tile.boundingBox())?.x ?? 0) - (bar?.x ?? 0)))
      .toBeLessThan(1);
  });

  test("a short row has no arrows, and there are none under 48rem even with a mouse", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await open(page, "/songs");
    await expect(arrow(page, "הבאים", SHORT)).toHaveCount(0);
    await expect(arrow(page, "הקודמים", SHORT)).toHaveCount(0);
    await page.setViewportSize({ width: 600, height: 900 });
    await expect(arrow(page, "הבאים")).toHaveCount(0);
    expect(await rowOf(page, LONG).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });

  test("on a phone's touch screen there are no arrows and part of the next tile shows", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, "/songs");
      await expect(arrow(page, "הבאים")).toBeHidden();
      const second = await rowOf(page, LONG).evaluate((region) => {
        const box = region.getBoundingClientRect();
        const tile = region.querySelectorAll("li")[1]?.getBoundingClientRect();
        return { cut: (tile?.left ?? 0) < box.left, seen: (tile?.right ?? 0) > box.left };
      });
      expect(second).toEqual({ cut: true, seen: true });
    } finally {
      await close();
    }
  });

  test("with reduced motion an arrow moves at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP);
    await open(page, "/songs");
    await arrow(page, "הבאים").click();
    const at = await rowOf(page, LONG).evaluate((region) => Math.abs(region.scrollLeft));
    expect(at).toBeGreaterThan(0);
  });
});

test.describe("what the page asks for", () => {
  // The portal as it opens is `pages.spec.ts`'s; here the two states it does not open.
  test("asks nothing of YouTube or the wiki, and a filtered or empty list has no sideways scroll", async ({
    page,
  }) => {
    const outside: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (!["localhost", "127.0.0.1"].includes(url.hostname)) outside.push(request.url());
    });
    await open(page, "/songs");
    for (const address of ["/songs?kind=player", "/songs?q=zzz"]) {
      await open(page, address);
      for (const width of [320, 390, 768, 1024, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await frames(page);
        expect(await sideways(page), `${address} ${width}`).toBe(0);
      }
    }
    expect(outside).toEqual([]);
  });

  test("a card without a picture shows the clef, never a broken picture", async ({ page }) => {
    await open(page, "/songs");
    expect(await page.locator("main img[src*='stills']").count()).toBe(0);
    // A song with no picture draws the clef (an svg) on its tile, not an empty image.
    const tiles = page.locator("main li", { has: page.locator('h3 a[href^="/songs/"]') });
    await expect(tiles.first().locator("svg")).toBeVisible();
    expect(await tiles.locator("img").count()).toBe(0);
  });
});

test.describe("with scripts off", () => {
  test.use({ javaScriptEnabled: false });

  test("the first photo, the shelves, the chips and the search button work", async ({ page }) => {
    await page.goto("/songs");
    await expect(page.getByText("אוסף השירים", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "הבאנר הבא" })).toBeHidden();
    await expect(page.getByRole("heading", { level: 2, name: "שירי יציע" })).toBeVisible();
    await page.getByRole("link", { name: /^שחקן/ }).click();
    await expect(page.locator("#results-title")).toHaveText("4 שירים");
    await page.getByRole("searchbox", { name: "חיפוש שיר" }).fill("רשימה א");
    await page
      .getByRole("search", { name: "חיפוש וסינון" })
      .getByRole("button", { name: "חיפוש" })
      .click();
    await expect(page).toHaveURL(/q=/);
    await expect(page).toHaveURL(/kind=player/);
    await expect(page.locator("#results-title")).toHaveText("שיר אחד");
  });

  test("a shelf has no arrows and scrolls on its own", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/songs");
    await expect(arrow(page, "הבאים")).toHaveCount(0);
    expect(await rowOf(page, LONG).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });
});
