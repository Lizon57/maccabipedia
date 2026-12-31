import { expect, test } from "@playwright/test";
import { paths, SAMPLE } from "./sample";
import { onScreen, open, wheel } from "./sound";

const SEASON = SAMPLE.double;

/** An upright A4 sheet between its margins: narrower than 48rem, so the phone's rules reach it. */
const PAPER = 718;

test.describe("on paper", () => {
  test("the header is whole, not slim, though the page was scrolled", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1280);
    try {
      await open(page, SEASON);
      await wheel(page, 900);
      const header = page.locator("header");
      await expect(header).toHaveAttribute("data-slim", "");
      await page.emulateMedia({ media: "print" });
      const styles = await header.evaluate((element) => {
        const style = getComputedStyle(element);
        return { position: style.position, clip: style.clipPath };
      });
      // It scrolls with the page and nothing of it is cut away.
      expect(styles).toEqual({ position: "relative", clip: "none" });
      // At the top of the document, not stuck to the window where it was scrolled.
      // (a pixel of tolerance: the header may start a hair above its box)
      // (polled: the header's own change of looks runs a moment after the media switch)
      await expect
        .poll(() =>
          header.evaluate((el) =>
            Math.abs(el.getBoundingClientRect().top - document.body.getBoundingClientRect().top),
          ),
        )
        .toBeLessThanOrEqual(1);
      await expect(page.getByRole("link", { name: "מכביפדיה, לעמוד הראשי" }).first()).toBeVisible();
    } finally {
      await close();
    }
  });

  test("a phone's slim header prints whole, with the site's name", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      await page.evaluate(() => window.scrollTo(0, 900));
      await expect(page.locator("header")).toHaveAttribute("data-slim", "");
      await expect(page.getByText("מכביפדיה", { exact: true })).toBeHidden();
      await page.emulateMedia({ media: "print" });
      await expect(page.getByText("מכביפדיה", { exact: true })).toBeVisible();
    } finally {
      await close();
    }
  });

  test("a table that scrolls inside prints at its full height", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, await SAMPLE.striker());
      const region = page.locator('section[aria-label="לפי עונה"]');
      // The sample's table is short. On screen only, it is given a small maximum height, so that
      // it scrolls inside as a long career does; the rule for paper must lift that.
      await page.addStyleTag({
        content: '@media screen { section[aria-label="לפי עונה"] { max-block-size: 120px; } }',
      });
      expect(await region.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
      await page.emulateMedia({ media: "print" });
      expect(await region.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
      // Its head and total row are plain rows then, not stuck over the others.
      const positions = await region.evaluate((el) => [
        getComputedStyle(el.querySelector("thead") as Element).position,
        getComputedStyle(el.querySelector("tfoot") as Element).position,
      ]);
      expect(positions).toEqual(["static", "static"]);
    } finally {
      await close();
    }
  });

  test("a closed list of games prints its first games, no column cut; an open one, all of them", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, await SAMPLE.longGamesClub());
      await page.setViewportSize({ width: PAPER, height: 1000 });
      const region = page.locator('section[aria-label="כל המשחקים"]');
      const rows = region.locator("tbody tr");
      const overflow = () => region.evaluate((el) => getComputedStyle(el).overflowX);
      // No wider than its box: else the last column is cut at the sheet's edge.
      const fits = () =>
        region
          .locator("table")
          .evaluate((el) => el.scrollWidth <= (el.parentElement?.clientWidth ?? 0));
      await page.emulateMedia({ media: "print" });
      await expect(rows).toHaveCount(10);
      expect(await overflow()).toBe("visible");
      expect(await fits()).toBe(true);
      await page.emulateMedia({ media: "screen" });
      await page.getByRole("button", { name: /^הצג הכל, כל המשחקים/ }).click();
      await expect(rows).toHaveCount(12);
      await page.emulateMedia({ media: "print" });
      expect(await overflow()).toBe("visible");
      expect(await region.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
      expect(await fits()).toBe(true);
    } finally {
      await close();
    }
  });

  test("a closed season of the career prints with its competitions", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1280);
    try {
      await open(page, await SAMPLE.striker());
      const closed = page.locator('tbody[data-open="false"]');
      await expect(closed.first()).toBeAttached();
      const rows = closed.first().locator("tr:not(:first-child)");
      expect(await rows.count()).toBeGreaterThan(0);
      // On screen the closed season shows its own row only.
      await expect(rows.first()).toBeHidden();
      const opener = closed.first().getByRole("button", { name: /^פירוט לפי מסגרת/ });
      await expect(opener).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(rows.first()).toBeVisible();
      // The plus / minus button is no use on paper.
      await expect(opener).toBeHidden();
    } finally {
      await close();
    }
  });

  test("a trophy cabinet prints every cup and season, though paper is as narrow as a phone's lines", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, PAPER);
    try {
      await open(page, paths.cabinet("basketball"));
      const links = page.locator("main section[data-closed] li a");
      const all = await links.count();
      expect(all).toBeGreaterThan(3);
      await expect(links.filter({ visible: true })).toHaveCount(0);
      const line = page.getByRole("button", { name: "דאבלים 1" });
      await expect(line).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(links.filter({ visible: true })).toHaveCount(all);
      await expect(line).toBeHidden();
    } finally {
      await close();
    }
  });

  test("the game search prints its whole record and nothing to choose", async ({ browser }) => {
    const { page, close } = await onScreen(browser, PAPER);
    try {
      await open(page, "/games");
      const record = page.getByRole("region", { name: "המאזן" });
      const percent = record.getByText("אחוז ניצחונות");
      const add = page.getByRole("group", { name: "הוספת תנאי" });
      await page.getByRole("button", { name: "תוצאה", exact: true }).click();
      const picker = page.getByRole("group", { name: "איך זה נגמר?" });
      await expect(picker).toBeVisible();
      await expect(percent).toBeHidden();
      await page.emulateMedia({ media: "print" });
      await expect(percent).toBeVisible();
      await expect(record.getByText("שערים")).toBeVisible();
      await expect(add).toBeHidden();
      await expect(picker).toBeHidden();
    } finally {
      await close();
    }
  });

  // What a sheet cuts shows only in a printed PDF; this keeps the rule on every row (T161).
  for (const [name, address, rows] of [
    ["the cabinet's cups", paths.cabinet("basketball"), "main section[data-closed] li a"],
    ["the most titled players", paths.cabinet("basketball"), "main section ol > li"],
    ["the leaders' rows", SAMPLE.double, 'section[aria-labelledby="leaders-heading"] ol > li'],
    ["the squad's tiles", paths.players(), "main h3 + ul > li"],
    ["the tiles of all the players", paths.players({ tab: "all" }), "#results ul > li"],
    [
      "a season's players",
      SAMPLE.newest,
      'section[aria-labelledby="squad-heading"] h3 + div > ul:first-child > li',
    ],
    ["the opponents' cards", paths.opponents(), "#results ul > li:has(a)"],
    ["the board's rows", paths.home(), "main section li:has(h3)"],
    ["the search's games", "/games", 'li[id^="found-"]'],
  ] as const) {
    test(`no sheet cuts a row: ${name}`, async ({ browser }) => {
      const { page, close } = await onScreen(browser, PAPER);
      try {
        await open(page, address);
        await page.emulateMedia({ media: "print" });
        // Drawn ones only: the filters' own rows are in the list's box too, hidden on paper.
        const found = page.locator(rows).filter({ visible: true });
        expect(await found.count()).toBeGreaterThan(0);
        const cut = await found.evaluateAll(
          (all) => all.filter((el) => getComputedStyle(el).breakInside !== "avoid").length,
        );
        expect(cut).toBe(0);
      } finally {
        await close();
      }
    });
  }

  test("a card of rows starts where there is room, its heads stay with their rows", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, PAPER);
    try {
      await open(page, paths.cabinet("basketball"));
      await page.emulateMedia({ media: "print" });
      // The case: its section in blocks and a card that may break, else half a sheet stays empty.
      const section = page.locator("main section", { has: page.locator("section h3") }).first();
      await expect(section).toHaveCSS("display", "block");
      await expect(section.locator("xpath=./div[last()]")).toHaveCSS("break-inside", "auto");
      const head = section.locator("section h3").first().locator("xpath=..");
      await expect(head).toHaveCSS("break-after", "avoid");
      // The leader of the most titled players is not cut either.
      const leader = page.locator("main section ol").first().locator("xpath=preceding::b[1]");
      const stage = leader.locator("xpath=ancestor::div[1]");
      await expect(stage).toHaveCSS("break-inside", "avoid");
    } finally {
      await close();
    }
  });

  test("the hidden button leaves no strip under its list", async ({ browser }) => {
    const { page, close } = await onScreen(browser, PAPER);
    try {
      for (const address of [await SAMPLE.longGamesClub(), SAMPLE.manyTables]) {
        await open(page, address);
        const buttons = page.locator("main button", { hasText: "הצג הכל" });
        expect(await buttons.count()).toBeGreaterThan(0);
        await page.emulateMedia({ media: "print" });
        // Where the button is all there is to read (its list's status is there, empty), or not drawn at all.
        const strips = await buttons.evaluateAll((all) =>
          all
            .map((el) => el.parentElement as HTMLElement)
            .filter((strip) =>
              [...strip.children].every(
                (part) => part.getBoundingClientRect().height === 0 || part.textContent === "",
              ),
            )
            .map((strip) => strip.offsetHeight),
        );
        expect(strips.length).toBeGreaterThan(0);
        expect(strips.filter((height) => height > 0)).toEqual([]);
        await page.emulateMedia({ media: "screen" });
      }
    } finally {
      await close();
    }
  });

  test("a closed section prints whole", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1280);
    try {
      await open(page, SEASON);
      const squad = page.locator('section[aria-labelledby="squad-heading"]');
      const place = squad.locator("[id^='squad-position-']").first();
      await squad.locator("[data-fold]").click();
      await expect(place).toBeHidden();
      await page.emulateMedia({ media: "print" });
      await expect(place).toBeVisible();
    } finally {
      await close();
    }
  });

  test("the fold signs and the contents are gone", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1280);
    try {
      await open(page, SEASON);
      await expect(
        page.locator('section[aria-labelledby="squad-heading"] > :first-child svg'),
      ).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(
        page.locator('section[aria-labelledby="squad-heading"] > :first-child svg'),
      ).toBeHidden();
      await expect(page.getByRole("navigation", { name: "תוכן עניינים" })).toBeHidden();
    } finally {
      await close();
    }
  });

  for (const [sport, game] of [
    ["football", SAMPLE.fullGame],
    ["basketball", SAMPLE.threeDigitGame],
    ["volleyball", SAMPLE.volleyballGame],
  ] as const) {
    test(`a ${sport} game prints both teams, each with its name`, async ({ browser }) => {
      const { page, close } = await onScreen(browser, PAPER);
      try {
        await open(page, await game());
        // By attribute, not by role: it is hidden on paper, and its neighbour is still found by it.
        const tabs = page.locator('[role="tablist"][aria-label="בחירת קבוצה"]');
        const names = await tabs.getByRole("tab").allInnerTexts();
        expect(names).toHaveLength(2);
        const teams = tabs.locator("xpath=following-sibling::div/div");
        await expect(teams.filter({ visible: true })).toHaveCount(1);
        await page.emulateMedia({ media: "print" });
        await expect(tabs).toBeHidden();
        for (const [i, name] of names.entries()) {
          await expect(teams.nth(i).getByText(name, { exact: true })).toBeVisible();
          await expect(teams.nth(i).getByRole("table")).toBeVisible();
        }
      } finally {
        await close();
      }
    });
  }

  test("a football game's timeline prints whole, with nothing to scroll", async ({ browser }) => {
    const { page, close } = await onScreen(browser, PAPER);
    try {
      await open(page, await SAMPLE.fullGame());
      const strip = page.getByRole("region", { name: /^ציר הזמן של המשחק/ });
      const hidden = () => strip.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(await hidden()).toBeGreaterThan(0);
      await page.emulateMedia({ media: "print" });
      expect(await hidden()).toBeLessThanOrEqual(0);
      await expect(page.getByText("גללו הצידה לכל המשחק")).toBeHidden();
    } finally {
      await close();
    }
  });

  test("a team's total row prints once, at the table's end", async ({ browser }) => {
    const { page, close } = await onScreen(browser, PAPER);
    try {
      await open(page, await SAMPLE.threeDigitGame());
      await page.emulateMedia({ media: "print" });
      // A footer group is drawn again on every sheet, the last one over what follows the table.
      const total = page.locator("main tfoot").first();
      await expect(total).toHaveCSS("display", "table-row-group");
    } finally {
      await close();
    }
  });

  test("a season's table prints every column under its full word", async ({ browser }) => {
    const { page, close } = await onScreen(browser, PAPER);
    try {
      await open(page, SEASON);
      const heads = page.locator('section[aria-labelledby="tables-heading"] table').first();
      const ratio = heads.getByRole("columnheader", { name: "שערים" });
      await expect(ratio).toBeHidden();
      await page.emulateMedia({ media: "print" });
      await expect(ratio).toBeVisible();
      const columns = heads.locator("thead tr:last-child th");
      await expect(columns.filter({ visible: true })).toHaveCount(await columns.count());
      expect(
        await heads.evaluate((el) => el.scrollWidth <= (el.parentElement?.clientWidth ?? 0)),
      ).toBe(true);
    } finally {
      await close();
    }
  });
});
