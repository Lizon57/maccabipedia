import { expect, type Page, test } from "@playwright/test";
import { paths, SAMPLE } from "./sample";
import { DESKTOP, open, PHONE, settled } from "./sound";

// The titles pages on the sample (`backend/tests/sample.py`, counted by hand there). Official titles:
// football 5 (the league of 1976/77; the State Cup of 1937/38, 1966/67 (edition of the page
// 1966/68) and 1976/77; the tote cup 2021/22, won on penalties), basketball 4 (the league, the State
// Cup and Europe of 1976/77; the State Cup of 2025/26), volleyball 1 (the league of 2022/23) and one
// promotion (1972/73), which counts nowhere. The newest by date: the basketball cup of 2025/26 and
// the volleyball league of 2022/23 have no game marked (placed by their season's end), then the
// football tote cup, 22 August 2021, 1:1 and won on penalties.

const BANNER = "section[aria-label='באנר התארים']";
const CABINET = "section[aria-labelledby='cabinet-title']";
/** Of the case's shelves alone, not of the lists of its filters (T200). */
const SHELF_LIST = `${CABINET} ul:not([popover] *)`;
const SHELF_BUTTON = `${CABINET} button:not([popovertarget])`;
const titled = (page: Page) => page.getByRole("region", { name: "שיאני התארים" }).first();
const current = (page: Page) => page.locator(`${BANNER} [role=group]:not([inert])`);

test.describe("the portal", () => {
  test("counts every branch the same in the banner, the cards and the cabinets", async ({
    page,
  }) => {
    await open(page, "/titles");
    await expect(page.getByRole("heading", { level: 1, name: "תארים" })).toBeAttached();
    await expect(current(page)).toContainText("ובארון כבר 5 תארים");
    const card = (name: string) => page.locator(`section[aria-labelledby='how-${name}']`);
    for (const [sport, total, rows] of [
      ["football", "5", ["3", "1", "1"]],
      ["basketball", "4", ["2", "1", "1"]],
      ["volleyball", "1", ["1"]],
    ] as const) {
      await expect(card(sport).locator("h3 b")).toHaveText(total);
      await expect(card(sport).locator("li > b")).toHaveText(rows as unknown as string[]);
    }
    // a card's rows add up to its total, the promotion is in none of them
    for (const sport of ["football", "basketball", "volleyball"] as const) {
      const total = Number(await card(sport).locator("h3 b").textContent());
      const sum = (await card(sport).locator("li > b").allTextContents()).reduce(
        (all, n) => all + Number(n),
        0,
      );
      expect(sum).toBe(total);
      await page.goto(paths.cabinet(sport));
      await expect(page.locator(`${CABINET} h2 + span`)).toHaveText(
        total === 1 ? "תואר אחד" : `${total} תארים`,
      );
      await page.goto("/titles");
    }
  });

  test("the card's title, its button and the slide's button open that branch's cabinet", async ({
    page,
  }) => {
    await open(page, "/titles");
    await page.locator("section[aria-labelledby='how-volleyball'] h3").getByRole("link").click();
    await expect(page).toHaveURL(paths.cabinet("volleyball"));
    await page.goBack();
    // The slide's button says the same words, so the card's is asked for in its section.
    await page
      .locator("section[aria-labelledby='how-basketball']")
      .getByRole("link", { name: "לארון התארים בכדורסל" })
      .click();
    await expect(page).toHaveURL(paths.cabinet("basketball"));
    await page.goBack();
    await current(page).getByRole("link", { name: "לארון התארים בכדורגל" }).click();
    await expect(page).toHaveURL(paths.cabinet("football"));
  });

  test("the latest title is on the stage with its game, the others are in the list by date", async ({
    page,
  }) => {
    await open(page, "/titles");
    // the newest by date is the basketball cup, with no game marked: its season is the only link
    const first = page.locator("section[aria-labelledby='latest'] article");
    await expect(first).toContainText("כדורסל · עונת 2025/26"); // "עונת" for a screen reader only
    await expect(first.getByRole("link")).toHaveCount(1);
    await expect(first.getByRole("link", { name: "עונת 2025/26" })).toHaveAttribute(
      "href",
      paths.season("basketball", "2025-26"),
    );
    const rows = page.locator("section[aria-labelledby='latest'] ol li");
    await expect(rows).toHaveCount(4);
    // the tote cup was won on penalties and its line says so, linked to the game
    const toto = rows.filter({ hasText: "גביע הטוטו" });
    await expect(toto).toContainText("ניצחון בפנדלים 1:1 על הפועל ירושלים");
    await expect(toto.getByRole("link", { name: /ניצחון בפנדלים 1:1/ })).toHaveAttribute(
      "href",
      /\/football\/games\/\d+$/,
    );
    // the ball is silent, so the link itself says the branch and the season
    await expect(
      toto.getByRole("link", { name: /^גביע הטוטו בכדורגל, עונת 2021\/22$/ }),
    ).toHaveAttribute("href", SAMPLE.newest);
    // a title with no game shows its season where the date goes, and no result line
    const noGame = rows.filter({ hasText: "2022/23" });
    await expect(noGame).toHaveCount(1);
    await expect(noGame.getByRole("link", { name: /ניצחון/ })).toHaveCount(0);
  });

  test("a finger gets 44px for every link, a mouse a block a third lower", async ({
    page,
    browser,
  }) => {
    const block = (of: Page) => of.locator("section[aria-labelledby='latest'] article + ol");
    // Not `onScreen`: 1024 is a tablet here, touch at a desktop's width.
    for (const width of [390, 1024]) {
      const context = await browser.newContext({
        hasTouch: true,
        viewport: { width, height: 900 },
      });
      try {
        const touch = await context.newPage();
        await open(touch, "/titles");
        const rows = block(touch).locator("li");
        const all = touch.locator("section[aria-labelledby='latest']").getByRole("link");
        for (const link of await all.all()) {
          expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
        }
        // the name's and the result's targets of one row touch without overlapping
        const boxes = await rows
          .filter({ hasText: "גביע הטוטו" })
          .getByRole("link")
          .evaluateAll((links) =>
            links.map((link) => link.getBoundingClientRect()).map((b) => [b.top, b.bottom]),
          );
        expect(boxes.length).toBe(2);
        expect(boxes[1]?.[0] ?? 0).toBeGreaterThanOrEqual((boxes[0]?.[1] ?? 0) - 0.5);
        if (width < 1024) continue;
        const tall = (await block(touch).boundingBox())?.height ?? 0;
        await page.setViewportSize({ width, height: 900 });
        await open(page, "/titles");
        const low = (await block(page).boundingBox())?.height ?? 0;
        expect(low / tall).toBeGreaterThan(0.6);
        expect(low / tall).toBeLessThan(0.7);
      } finally {
        await context.close();
      }
    }
  });

  test("on a phone the newest title is low, and the four before it stand two in a row", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, "/titles");
    const latest = page.locator("section[aria-labelledby='latest']");
    // It was 437px, with the cup over the words (owner: half of it).
    expect((await latest.locator("article").boundingBox())?.height).toBeLessThan(240);
    const cells = await latest
      .locator("ol li")
      .evaluateAll((all) =>
        all.map((cell) => cell.getBoundingClientRect()).map(({ top, width }) => [top, width]),
      );
    const [one, two, three, four] = cells;
    expect(two).toEqual(one);
    expect(four).toEqual(three);
    expect(three?.[0]).toBeGreaterThan(one?.[0] ?? 0);
  });

  test("a result line that wraps keeps its normal line height", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await open(page, "/titles");
    const line = page
      .locator("section[aria-labelledby='latest'] ol li")
      .filter({ hasText: "גביע הטוטו" })
      .locator("p")
      .first();
    const { lines, spread, size } = await line.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0);
      const tops = new Set(rects.map((r) => Math.round(r.top)));
      return {
        lines: tops.size,
        spread: Math.max(...rects.map((r) => r.bottom)) - Math.min(...rects.map((r) => r.top)),
        size: Number.parseFloat(getComputedStyle(el).fontSize),
      };
    });
    // it wraps, and its lines stand one under the other at a text line's height each: the 44px
    // target's padding does not push them apart
    expect(lines).toBeGreaterThanOrEqual(2);
    expect(spread).toBeLessThan(size * 1.6 * lines + 4);
  });

  test("it is under the Maccabi heading of the menu", async ({ page }) => {
    await open(page, "/titles");
    await expect(page.locator("#site-nav [aria-current]")).toContainText("מכבי תל אביב");
  });
});

test.describe("the banner", () => {
  test("moves by its controls from the keyboard and stops for good once one is used", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, "/titles");
    await expect(current(page).locator("p").first()).toHaveText("הכוכב החמישי כבר כאן!");
    await page.getByRole("button", { name: "הבאנר הבא" }).focus();
    await page.keyboard.press("Enter");
    await expect(current(page).locator("p").first()).toHaveText("הכדורסל חוגגים 4 תארים");
    await page.keyboard.press("Enter");
    await expect(current(page).locator("p").first()).toHaveText("עושים כבוד לכדורעף");
    await expect(page.getByRole("button", { name: "החלפה אוטומטית" })).toBeVisible();
    expect(await page.locator(`${BANNER} [role=group]`).count()).toBe(3);
    for (const control of await page.locator(`${BANNER} button`).all()) {
      expect(((await control.boundingBox())?.height ?? 0) >= 44).toBe(true);
      expect(await control.getAttribute("aria-label")).toBeTruthy();
    }
  });

  test("moves by itself and waits under the mouse and with the focus", async ({ page }) => {
    await page.clock.install();
    await open(page, "/titles");
    await expect(page.getByRole("button", { name: "עצירת ההחלפה" })).toBeVisible();
    await page.clock.runFor(6100);
    await expect(current(page).locator("p").first()).toHaveText("הכדורסל חוגגים 4 תארים");
    await page.getByRole("button", { name: "הבאנר הבא" }).hover();
    await page.clock.runFor(20000);
    await expect(current(page).locator("p").first()).toHaveText("הכדורסל חוגגים 4 תארים");
    await page.mouse.move(0, 0);
    await page.getByRole("button", { name: "עצירת ההחלפה" }).focus();
    await page.clock.runFor(20000);
    await expect(current(page).locator("p").first()).toHaveText("הכדורסל חוגגים 4 תארים");
  });

  test("reduced motion starts it stopped", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/titles");
    await expect(page.getByRole("button", { name: "החלפה אוטומטית" })).toBeVisible();
  });

  test("without scripts the first slide stays, its button works and nothing is to press", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/titles");
    await expect(page.locator(`${BANNER} [role=group]:not([inert]) p`).first()).toHaveText(
      "הכוכב החמישי כבר כאן!",
    );
    await expect(page.locator(`${BANNER} button`).first()).toBeHidden();
    await page.locator(`${BANNER} [role=group]`).first().getByRole("link").click();
    await expect(page).toHaveURL(paths.cabinet("football"));
    await context.close();
  });
});

test.describe("a cabinet", () => {
  test("has a cup for every title on a shelf whose number says so, each opening its season", async ({
    page,
  }) => {
    await open(page, paths.cabinet("football"));
    await expect(page.getByRole("heading", { level: 1, name: "ארון התארים" })).toBeVisible();
    await expect(page.getByText("5 תארים רשמיים בכדורגל, גביע לכל זכייה.")).toBeVisible();
    // every shelf is a named region: its name and its number
    const cases = page.getByRole("region", {
      name: /^(אליפות המדינה|גביע המדינה|גביע הטוטו) \d+$/,
    });
    await expect(cases).toHaveCount(3);
    for (const shelf of await cases.all()) {
      const number = Number(await shelf.locator("h3 b").textContent());
      await expect(shelf.locator("li")).toHaveCount(number);
    }
    // the State Cup: newest first, the edition 1966/67 opens the page 1966/68
    const cup = page.getByRole("region", { name: "גביע המדינה 3" });
    await expect(cup.locator("li a")).toHaveText(
      ["1976/77", "1966/67", "1937/38"].map((s) => new RegExp(s)),
    );
    await cup.getByRole("link", { name: /1966\/67/ }).click();
    await expect(page).toHaveURL(SAMPLE.twoYears);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("1966");
  });

  test("a cup's link has a spoken name with the competition and the season", async ({ page }) => {
    await open(page, paths.cabinet("basketball"));
    await expect(page.getByRole("link", { name: "אליפות המדינה 1976/77" })).toHaveAttribute(
      "href",
      SAMPLE.manyTables,
    );
    await expect(page.getByRole("link", { name: "גביע המדינה 2025/26" })).toBeVisible();
  });

  test("draws a line under every row of cups, at the height of the row", async ({ page }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, paths.cabinet("basketball"));
      if (width === PHONE.width) {
        for (const line of await page.locator(`${CABINET} h3 + button`).all()) await line.click();
      }
      const rows = await page.locator(SHELF_LIST).evaluateAll((lists) =>
        lists.map((list) => {
          const items = [...list.querySelectorAll("li")];
          const box = items.map((item) => item.getBoundingClientRect());
          return {
            row: box[0]?.height ?? 0,
            lines: new Set(box.map((b) => Math.round(b.top))).size,
            height: list.getBoundingClientRect().height,
            padding:
              Number.parseFloat(getComputedStyle(list).paddingTop) +
              Number.parseFloat(getComputedStyle(list).paddingBottom),
            size: getComputedStyle(list).backgroundSize,
          };
        }),
      );
      for (const shelf of rows) {
        expect(shelf.size).toMatch(new RegExp(`${shelf.row}px$`));
        // the list is as high as its rows: a line is drawn under each, a short last one too
        expect(Math.abs(shelf.height - shelf.padding - shelf.lines * shelf.row)).toBeLessThan(1.5);
      }
    }
  });

  test("on a phone each competition is a line that opens its cups, by press and by keyboard", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, paths.cabinet("football"));
    const shelf = page.getByRole("region", { name: "גביע המדינה 3" });
    const line = shelf.getByRole("button", { name: "גביע המדינה 3" });
    await expect(page.locator(`${CABINET} h3 + button[aria-expanded=false]`)).toHaveCount(3);
    await expect(page.locator(`${CABINET} ul`).filter({ visible: true })).toHaveCount(0);
    await expect(shelf.getByText("האחרון: 1976/77")).toBeVisible();

    // the whole line is the button, and nothing in it is cut
    const head = await line.locator("xpath=..").boundingBox();
    expect(await line.boundingBox()).toEqual(head);
    expect(head?.height).toBeGreaterThanOrEqual(44);

    await line.click();
    await expect(line).toHaveAttribute("aria-expanded", "true");
    await expect(shelf.getByRole("link")).toHaveCount(3);
    await expect(page.locator(`${CABINET} ul`).filter({ visible: true })).toHaveCount(1);

    // Back finds it as it was left
    await shelf.getByRole("link", { name: /1937\/38/ }).click();
    await expect(page).not.toHaveURL(paths.cabinet("football"));
    await page.goBack();
    await expect(line).toHaveAttribute("aria-expanded", "true");

    await line.focus();
    await page.keyboard.press("Enter");
    await expect(line).toHaveAttribute("aria-expanded", "false");
    await expect(shelf.getByRole("link")).toHaveCount(0);
  });

  test("with large text on a narrow phone nothing on a line or a bar runs into its neighbour", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: PHONE.height });
    await open(page, paths.cabinet("basketball"));
    await page.addStyleTag({ content: "html { font-size: 32px !important; }" });
    // from the start (the right) to the end: the cups, the name, the count, the sign; the title, the note
    const gaps = await page.locator("main section").evaluateAll((sections) => {
      const text = (node: Element) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return range.getBoundingClientRect();
      };
      const between = (parts: DOMRect[]) =>
        parts.slice(1).map((part, index) => (parts[index]?.left ?? Number.NaN) - part.right);
      return sections.flatMap((section) => {
        const line = section.querySelector(":scope > div > h3");
        const button = line?.nextElementSibling;
        if (line && button) {
          const cups = [...(line.previousElementSibling?.querySelectorAll("svg") ?? [])];
          const sign = button.querySelector("svg");
          const [name, count] = [line.querySelector("span"), line.querySelector("b")];
          const cup = cups.at(-1);
          if (!cup || !name || !count || !sign) return [Number.NaN];
          return between([
            cup.getBoundingClientRect(),
            text(name),
            text(count),
            sign.getBoundingClientRect(),
          ]);
        }
        const title = section.querySelector(":scope > div > h2");
        const note = title?.nextElementSibling;
        if (!title || !note) return [];
        const [one, other] = [text(title), text(note)];
        // beside each other, or one under the other
        return [Math.max(one.left - other.right, other.top - one.bottom)];
      });
    });
    expect(gaps.length).toBeGreaterThan(10);
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(0);
  });

  test("from 768, and without scripts on a phone, every cup is there and nothing folds", async ({
    page,
    browser,
  }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await open(page, paths.cabinet("football"));
    await expect(page.locator(`${SHELF_LIST} li`).filter({ visible: true })).toHaveCount(5);
    await expect(page.locator(SHELF_BUTTON).filter({ visible: true })).toHaveCount(0);

    const context = await browser.newContext({ javaScriptEnabled: false, viewport: PHONE });
    const plain = await context.newPage();
    await plain.goto(paths.cabinet("football"));
    await expect(plain.locator(`${SHELF_LIST} li`).filter({ visible: true })).toHaveCount(5);
    await expect(plain.locator(SHELF_BUTTON).filter({ visible: true })).toHaveCount(0);
    await context.close();
  });

  test("the seasons of several titles: a league and a State Cup, and three or more with their cups", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, paths.cabinet("basketball"));
    // 1976/77: the league, the State Cup and Europe
    const behind = page.getByRole("region", { name: "מאחורי המספרים" });
    await expect(behind.getByRole("link")).toHaveCount(0);
    await behind.getByRole("button", { name: "דאבלים 1" }).click();
    await expect(behind.getByRole("link", { name: "1976/77" })).toHaveAttribute(
      "href",
      SAMPLE.manyTables,
    );
    await behind.getByRole("button", { name: "שלושה תארים ויותר בעונה 1" }).click();
    const season = page.getByRole("region", { name: "שלושה תארים" }).getByRole("link");
    // the cups say which titles, in the order of the shelves; the words are for a screen reader only
    await expect(season).toHaveAccessibleName(
      /^1976\/77\s*: גביע המדינה, אליפות המדינה, גביע אירופה$/,
    );
    await expect(season.locator("svg")).toHaveCount(3);

    // no such season, no section
    await open(page, paths.cabinet("volleyball"));
    await expect(page.getByRole("heading", { name: "מאחורי המספרים" })).toHaveCount(0);
  });

  test("lists the promotions of volleyball in one line, linked, and counts them nowhere", async ({
    page,
  }) => {
    await open(page, paths.cabinet("volleyball"));
    // one title, one cup: the promotion is no cup and no count
    await expect(page.locator(`${SHELF_LIST} li`)).toHaveCount(1);
    const line = page.getByText("ועוד עליית ליגה אחת, שאינה נספרת בתארים:");
    await expect(line).toBeVisible();
    await expect(line.getByRole("link", { name: "1972/73" })).toHaveAttribute(
      "href",
      SAMPLE.promotion,
    );
    await open(page, paths.cabinet("football"));
    await expect(page.getByText("שאינן נספרות")).toHaveCount(0);
  });

  test("the most titled players: the leader on the stage, the rest under him, everyone at a press", async ({
    page,
  }) => {
    await open(page, paths.cabinet("football"));
    const block = titled(page);
    // the forward: the league and the cup of 1976/77 and the tote cup of 2021/22; the keeper: two
    await expect(block).toContainText("35 שחקנים זכו בתואר");
    await expect(block.getByText("3 תארים", { exact: true })).toBeVisible();
    await expect(block.getByRole("link").first()).toHaveText("חלוץ");
    await expect(block).toContainText("1976–היום");
    await expect(block).toContainText("1 אליפות");
    const rows = block.locator("ol > li");
    await expect(rows).toHaveCount(4);
    await expect(rows.first()).toHaveText(
      /^2 תארים\s*שוער\s*1976–1977\s*1 אליפות\s*1 גביע המדינה$/,
    );
    const height = async () => (await block.boundingBox())?.height ?? 0;
    const closed = await height();
    await block.getByRole("button", { name: "הצג הכל, שיאני התארים" }).click();
    await expect(rows).toHaveCount(34);
    // it opens in the room it and its button had: nothing below moves
    await expect(block.getByRole("region", { name: "שיאני התארים" })).toBeVisible();
    expect(Math.abs((await height()) - closed)).toBeLessThan(2.5);
    await rows.last().getByRole("link").click();
    await expect(page).toHaveURL(/\/players\/\d+$/);
    await page.goBack();
    await expect(rows).toHaveCount(34);
    await expect(block.getByRole("button", { name: /^הצג/ })).toHaveCount(0);
  });

  test("the most titled players: opening keeps the height at every width, and a press on the stage opens the leader", async ({
    page,
  }) => {
    for (const width of [320, 360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, paths.cabinet("football"));
      const block = titled(page);
      const height = async () => (await block.boundingBox())?.height ?? 0;
      const closed = await height();
      await block.getByRole("button", { name: "הצג הכל, שיאני התארים" }).click();
      await expect(block.locator("ol > li")).toHaveCount(34);
      expect(Math.abs((await height()) - closed), `at ${width}`).toBeLessThan(2.5);
    }
    // the leader's link covers the stage: a press anywhere on it, here on his cups' names
    const cups = titled(page).getByText("1 אליפות").first();
    await cups.scrollIntoViewIfNeeded();
    const at = await cups.boundingBox();
    if (at === null) throw new Error("no cups on the stage");
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    await expect(page).toHaveURL(/\/players\/\d+$/);
  });

  test("the most titled players: on a phone the leader's cups stand in two even columns", async ({
    page,
  }) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: PHONE.height });
      await open(page, paths.cabinet("football"));
      // Each kind of cup: the picture with its number and name.
      const boxes = await titled(page)
        .locator("b")
        .locator("xpath=../..")
        .evaluateAll((all) =>
          all
            .map((kind) => kind.getBoundingClientRect())
            .map(({ right, width: wide }) => [Math.round(right), Math.round(wide)]),
        );
      expect(boxes.length, `at ${width}`).toBeGreaterThan(1);
      expect(new Set(boxes.map(([, wide]) => wide)).size).toBe(1);
      expect(new Set(boxes.map(([right]) => right)).size).toBe(2);
    }
  });

  test("the most titled players: a long name on the stage stays on one line from 768", async ({
    page,
  }) => {
    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, paths.cabinet("football"));
      const name = titled(page).getByRole("link").first();
      const lines = await name.evaluate((link) => {
        link.textContent = "אלכסנדר ברקוביץ'";
        return link.getClientRects().length;
      });
      expect(lines, `at ${width}`).toBe(1);
    }
  });

  test("the most titled players: no promotion counts, and the title says what each cup is", async ({
    page,
  }) => {
    await open(page, paths.cabinet("volleyball"));
    const block = titled(page);
    await expect(block).toContainText("שחקן אחד זכה בתואר");
    await expect(block.locator("ol")).toHaveCount(0);
    await expect(block.getByRole("button", { name: /הצג/ })).toHaveCount(0);
    await block.locator("h2 button").click();
    await expect(page.getByRole("dialog").locator("li")).toHaveText(["אליפות"]);
    // every cup of the legend is whole on its tile, and the tiles do not touch
    await open(page, paths.cabinet("football"));
    await titled(page).locator("h2 button").click();
    const signs = await page
      .getByRole("dialog")
      .locator("li svg")
      .evaluateAll((all) =>
        all.map((svg) => {
          const cup = svg.getBoundingClientRect();
          const tile = (svg.parentElement as Element).getBoundingClientRect();
          const inside = cup.left > tile.left && cup.right < tile.right && cup.top > tile.top;
          return { inside: inside && cup.bottom < tile.bottom, top: tile.top, bottom: tile.bottom };
        }),
      );
    expect(signs.length).toBeGreaterThan(1);
    for (const [index, sign] of signs.entries()) {
      expect(sign.inside).toBe(true);
      expect(sign.top).toBeGreaterThan(signs[index - 1]?.bottom ?? Number.NEGATIVE_INFINITY);
    }
  });

  test("the crumbs lead back to the portal", async ({ page }) => {
    await open(page, paths.cabinet("football"));
    await page
      .getByRole("navigation", { name: "נתיב ניווט" })
      .getByRole("link", { name: "תארים" })
      .click();
    await expect(page).toHaveURL("/titles");
  });

  test("handball and an unknown sport have no cabinet", async ({ page }) => {
    for (const address of ["/handball/titles", "/tennis/titles"]) {
      const response = await page.goto(address);
      expect(response?.status(), address).toBe(404);
      await expect(page.getByRole("heading", { name: "העמוד לא נמצא" }), address).toBeVisible();
    }
  });
});

test.describe("the menu", () => {
  test("opens the portal from the name and a cabinet from each ball, handball stays grey @smoke", async ({
    page,
  }) => {
    await open(page, "/");
    const nav = page.getByRole("navigation", { name: "תפריט ראשי" });
    await expect(nav.locator(`a[href="${paths.titles()}"]`)).toHaveCount(1);
    for (const [sport, branch] of [
      ["football", "כדורגל"],
      ["basketball", "כדורסל"],
      ["volleyball", "כדורעף"],
    ] as const) {
      const ball = nav.locator(`a[href="${paths.cabinet(sport)}"]`);
      await expect(ball).toHaveCount(1);
      await expect(ball).toHaveAttribute("aria-label", `תארים, ${branch}`);
    }
    await expect(nav.locator("a[href*='handball']")).toHaveCount(0);
  });

  test("the phone menu has them too", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, "/");
    await page.getByRole("button", { name: "פתיחת התפריט" }).click();
    const nav = page.getByRole("navigation", { name: "תפריט ראשי" });
    await expect(nav.getByRole("link", { name: "תארים, כדורסל" })).toHaveAttribute(
      "href",
      paths.cabinet("basketball"),
    );
  });
});

test("a cabinet's filters rank its players, and one press lets go of them all", async ({
  page,
}) => {
  await open(page, paths.cabinet("football"));
  const block = titled(page);
  const choose = async (button: string, choice: string) => {
    const [name] = button.split(":");
    await block.getByRole("button", { name: button }).click();
    await page
      .getByRole("dialog", { name })
      .getByRole("link", { name: choice, exact: true })
      .click();
  };
  await choose("שחקן בית או זר: הכול", "שחקן בית");
  await expect(page).toHaveURL(/\/football\/titles\?origin=home/);
  await expect(block).toContainText("שחקן אחד זכה בתואר");
  await expect(block.getByRole("link", { name: "שוער" })).toBeVisible();
  await choose("תארים: הכול", "אליפות");
  await expect(page).toHaveURL(/origin=home&cup=plate/);
  await expect(block).toContainText("שחקן אחד זכה באליפות");
  // nobody of the sample's footballers is foreign
  await choose("שחקן בית או זר: שחקן בית", "זר");
  await expect(block).toContainText("לא נמצאו שחקנים");
  await block.getByRole("link", { name: "ניקוי הסינון" }).click();
  await expect(page).toHaveURL(paths.cabinet("football"));
  await expect(block).toContainText("35 שחקנים זכו בתואר");
});

for (const [where, address, both] of [
  ["leaders", "/players?tab=leaders", /tab=leaders&origin=home&position=goalkeeper/],
  ["a cabinet", paths.cabinet("football"), /titles\?origin=home&position=goalkeeper/],
] as const) {
  test(`${where}: with the answer late, two quick choices both count and the focus stays`, async ({
    page,
  }) => {
    await open(page, address);
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/[?&]_rsc=/, async (route) => {
      await held;
      await route.continue();
    });
    const choose = async (key: string, choice: string) => {
      await page.locator(`button[popovertarget="drop-${key}"]`).first().press("Enter");
      const list = page.locator(`#drop-${key}`);
      // the list moves the focus to its chosen line a moment after it opens
      await expect(list.locator("a[aria-current]")).toBeFocused();
      await list.getByRole("link", { name: choice }).press("Enter");
    };
    await choose("origin", "שחקן בית");
    await choose("position", "שוער");
    const button = page.locator(`button[popovertarget="drop-position"]`).first();
    // past the 250 ms the list is covered, and the drop-downs are not
    await expect(page.getByText("טוענים את השחקנים…").first()).toBeVisible();
    await expect(button).toBeFocused();
    await expect(button).toContainText("שוער");
    release();
    await expect(page).toHaveURL(both);
    await expect(page.getByText("טוענים את השחקנים…")).toHaveCount(0);
    await expect(button).toBeFocused();
  });
}

for (const [where, address] of [
  ["leaders", "/players?tab=leaders&origin=home#results"],
  ["the squad", "/players?origin=home#results"],
  ["a cabinet", `${paths.cabinet("football")}?origin=home#titled-football`],
] as const) {
  test(`${where}: Back from a player returns to the reader's place in a filtered list`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    await open(page, address);
    const player = page.locator("#main-content a[href^='/players/']:visible").last();
    await player.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await settled(page);
    const before = await page.evaluate(() => window.scrollY);
    await player.click();
    await expect(page).toHaveURL(/\/players\/\d+$/);
    await page.goBack();
    await expect(page).toHaveURL(/origin=home$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 5);
  });
}

test("one title of one decade, on the portal and in a cabinet beside the players' own filters (T200)", async ({
  page,
}) => {
  const choose = async (key: string, to: RegExp) => {
    await page.locator(`button[popovertarget="drop-${key}"]`).first().click();
    await page.locator(`#drop-${key}`).getByRole("link", { name: to }).click();
  };
  await open(page, "/titles");
  const card = page.locator("section[aria-labelledby='how-football']");
  await choose("title", /^גביע/);
  await expect(card.locator("li > b")).toHaveText(["3"]);
  await choose("decade", /60/);
  await expect(card.locator("li > b")).toHaveText(["1"]);
  await expect(current(page)).toContainText("ובארון כבר 5 תארים");

  await open(page, `${paths.cabinet("football")}?origin=home`);
  await choose("title", /^דאבל ומעלה/);
  await expect(page).toHaveURL(/\?origin=home&title=double#cabinet-title$/);
  await expect(page.locator(`${CABINET} h2 + span`)).toHaveText("2 תארים");
  await expect(titled(page)).toContainText("שחקן אחד זכה בתואר");
});
