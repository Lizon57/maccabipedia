import { expect, type Page, test } from "@playwright/test";
import { paths } from "./sample";
import { axeViolations, open } from "./sound";

// The titles pages on the sample (`backend/tests/sample.py`, counted by hand there). Official titles:
// football 5 (the league of 1976/77; the State Cup of 1937/38, 1966/67 (edition of the page
// 1966/68) and 1976/77; the tote cup 2021/22, won on penalties), basketball 4 (the league, the State
// Cup and Europe of 1976/77; the State Cup of 2025/26), volleyball 1 (the league of 2022/23) and one
// promotion (1972/73), which counts nowhere. The newest by date: the basketball cup of 2025/26 and
// the volleyball league of 2022/23 have no game marked (placed by their season's end), then the
// football tote cup, 22 August 2021, 1:1 and won on penalties.

const BANNER = "section[aria-label='באנר התארים']";
const CABINET = "section[aria-labelledby='cabinet-title']";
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
      await expect(page.locator(`${CABINET} > h2 small`)).toHaveText(
        total === 1 ? "תואר אחד" : `${total} תארים`,
      );
      await page.goto("/titles");
    }
  });

  test("the card's button and the slide's button open that branch's cabinet", async ({ page }) => {
    await open(page, "/titles");
    await page.getByRole("link", { name: "לארון התארים בכדורסל" }).click();
    await expect(page).toHaveURL(paths.cabinet("basketball"));
    await page.goBack();
    await current(page).getByRole("link", { name: "קח אותי לשם" }).click();
    await expect(page).toHaveURL(paths.cabinet("football"));
  });

  test("the latest title is on the stage with its game, the others are in the list by date", async ({
    page,
  }) => {
    await open(page, "/titles");
    // the newest by date is the basketball cup, with no game marked: the season's button only
    const first = page.locator("section[aria-labelledby='latest'] article");
    await expect(first).toContainText("כדורסל · עונת 2025/26");
    await expect(first.getByRole("link", { name: "לעמוד המשחק" })).toHaveCount(0);
    await expect(first.getByRole("link", { name: "לעונה" })).toHaveAttribute(
      "href",
      paths.season("basketball", "2025-26"),
    );
    const rows = page.locator("section[aria-labelledby='latest'] ol li");
    await expect(rows).toHaveCount(6);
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
    ).toHaveAttribute("href", paths.season("football", "2021-22"));
    // a title with no game shows its season where the date goes, and no result line
    const noGame = rows.filter({ hasText: "2022/23" });
    await expect(noGame).toHaveCount(1);
    await expect(noGame.getByRole("link", { name: /ניצחון/ })).toHaveCount(0);
    // every link of a row is at least 44px high
    for (const link of await rows.getByRole("link").all()) {
      expect(((await link.boundingBox())?.height ?? 0) >= 43.5).toBe(true);
    }
    // the name's and the result's targets of one row touch without overlapping
    const boxes = await toto
      .getByRole("link")
      .evaluateAll((links) =>
        links.map((link) => link.getBoundingClientRect()).map((b) => [b.top, b.bottom]),
      );
    expect(boxes.length).toBe(2);
    expect(boxes[1]?.[0] ?? 0).toBeGreaterThanOrEqual((boxes[0]?.[1] ?? 0) - 0.5);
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
    expect(lines).toBe(2);
    expect(spread).toBeLessThan(size * 1.6 * 2 + 4);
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
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, "/titles");
    await expect(current(page).getByRole("heading")).toHaveText("הכוכב החמישי כבר כאן!");
    await page.getByRole("button", { name: "הבאנר הבא" }).focus();
    await page.keyboard.press("Enter");
    await expect(current(page).getByRole("heading")).toHaveText("הכדורסל חוגגים 4 תארים");
    await page.keyboard.press("Enter");
    await expect(current(page).getByRole("heading")).toHaveText("עושים כבוד לכדורעף");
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
    await expect(current(page).getByRole("heading")).toHaveText("הכדורסל חוגגים 4 תארים");
    await page.getByRole("button", { name: "הבאנר הבא" }).hover();
    await page.clock.runFor(20000);
    await expect(current(page).getByRole("heading")).toHaveText("הכדורסל חוגגים 4 תארים");
    await page.mouse.move(0, 0);
    await page.getByRole("button", { name: "עצירת ההחלפה" }).focus();
    await page.clock.runFor(20000);
    await expect(current(page).getByRole("heading")).toHaveText("הכדורסל חוגגים 4 תארים");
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
    await expect(
      page.locator(`${BANNER} [role=group]:not([inert])`).getByRole("heading"),
    ).toHaveText("הכוכב החמישי כבר כאן!");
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
    await expect(page).toHaveURL(paths.season("football", "1966-68"));
    await expect(page.getByRole("heading", { level: 1 })).toContainText("1966");
  });

  test("a cup's link has a spoken name with the competition and the season", async ({ page }) => {
    await open(page, paths.cabinet("basketball"));
    await expect(page.getByRole("link", { name: "אליפות המדינה 1976/77" })).toHaveAttribute(
      "href",
      paths.season("basketball", "1976-77"),
    );
    await expect(page.getByRole("link", { name: "גביע המדינה 2025/26" })).toBeVisible();
  });

  test("draws a line under every row of cups, at the height of the row", async ({ page }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, paths.cabinet("basketball"));
      const rows = await page.locator(`${CABINET} ul`).evaluateAll((lists) =>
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

  test("lists the promotions of volleyball in one line, linked, and counts them nowhere", async ({
    page,
  }) => {
    await open(page, paths.cabinet("volleyball"));
    // one title, one cup: the promotion is no cup and no count
    await expect(page.locator(`${CABINET} ul li`)).toHaveCount(1);
    const line = page.getByText("ועוד עליית ליגה אחת, שאינה נספרת בתארים:");
    await expect(line).toBeVisible();
    await expect(line.getByRole("link", { name: "1972/73" })).toHaveAttribute(
      "href",
      paths.season("volleyball", "1972-73"),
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
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toHaveText(
      /^2 תארים\s*שוער\s*1976–1977\s*1 אליפות\s*1 גביע המדינה$/,
    );
    const closed = (await rows.first().locator("..").boundingBox())?.height ?? 0;
    await block.getByRole("button", { name: "הצג הכל, שיאני התארים" }).click();
    await expect(rows).toHaveCount(34);
    const box = block.getByRole("region", { name: "שיאני התארים" });
    // it opens in the room it had: only the scroll is new
    expect(Math.abs(((await box.boundingBox())?.height ?? 0) - closed)).toBeLessThan(2.5);
    await rows.last().getByRole("link").click();
    await expect(page).toHaveURL(/\/players\/\d+$/);
    await page.goBack();
    await expect(rows).toHaveCount(34);
    await block.getByRole("button", { name: "הצג פחות, שיאני התארים" }).click();
    await expect(rows).toHaveCount(6);
  });

  test("the most titled players: opening keeps the height at every width, and a press on the stage opens the leader", async ({
    page,
  }) => {
    for (const width of [320, 360, 390, 768]) {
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
    await block.getByRole("button", { name: "שיאני התארים" }).click();
    await expect(page.getByRole("dialog").locator("li")).toHaveText(["אליפות"]);
  });

  test("links to the other cabinets, the portal and no handball", async ({ page }) => {
    await open(page, paths.cabinet("football"));
    const others = page.getByRole("navigation", { name: "ארונות של ענפים אחרים" });
    await expect(others.getByRole("link")).toHaveText(["כדורסל", "כדורעף"]);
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
      await expect(page.getByRole("heading", { name: "הדף לא נמצא" }), address).toBeVisible();
    }
  });

  test("has no sideways scroll at 320, 390, 768 and 1280", async ({ page }) => {
    for (const address of ["/titles", paths.cabinet("basketball")]) {
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await open(page, address);
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(over, `${address} at ${width}`).toBeLessThanOrEqual(0);
      }
    }
  });
});

test.describe("sound", () => {
  for (const [name, address] of [
    ["the portal", "/titles"],
    ["a cabinet", paths.cabinet("basketball")],
  ] as const) {
    for (const width of [390, 1280]) {
      test(`${name} has no axe violation at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await open(page, address);
        expect(await axeViolations(page)).toEqual([]);
      });
    }
  }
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
    await page.setViewportSize({ width: 390, height: 800 });
    await open(page, "/");
    await page.getByRole("button", { name: "פתיחת התפריט" }).click();
    const nav = page.getByRole("navigation", { name: "תפריט ראשי" });
    await expect(nav.locator(`a[href="${paths.cabinet("basketball")}"]`)).toBeVisible();
  });
});
