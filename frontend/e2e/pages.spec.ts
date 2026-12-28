import { expect, type Locator, type Page, test } from "@playwright/test";
import { gameDetail, gamePath, opponentPath, playerPath, songPath } from "./sample";
import {
  axeViolations,
  type KnownFinding,
  onScreen,
  open,
  problems,
  UNBUILT_ENTRIES,
  WIDTHS,
  watchErrors,
} from "./sound";

// `axeSkip`: a known finding of the site (a rule, on the nodes it names only).
type Target = {
  name: string;
  path: () => Promise<string>;
  season?: boolean;
  axeSkip?: KnownFinding[];
  /** The Windows subset (`@smoke`) runs the sound tests of these only. */
  smoke?: boolean;
};

// `closed`: a season page whose axe check also runs with every section closed (one per sport).
const season = (sport: string, slug: string, closed = false): Target => ({
  name: `${sport} season ${slug}`,
  path: async () => `/${sport}/seasons/${slug}`,
  season: closed,
});

const TARGETS: Target[] = [
  {
    name: "football game 8254",
    path: () => gamePath("football", 8254),
    smoke: true,
  },
  { name: "football game 23940", path: () => gamePath("football", 23940) },
  { name: "basketball game 55558", path: () => gamePath("basketball", 55558) },
  { name: "volleyball game 36517", path: () => gamePath("volleyball", 36517) },
  season("football", "1976-77", true),
  season("football", "1993-94"),
  { ...season("football", "2021-22"), smoke: true },
  season("basketball", "1976-77", true),
  season("volleyball", "2022-23", true),
  {
    name: "football player",
    path: () => playerPath("football", 8254, "חלוץ"),
    smoke: true,
  },
  { name: "basketball player", path: () => playerPath("basketball", 52229, "שחקן 2") },
  { name: "football opponent of two names", path: () => opponentPath("football", 8255) },
  { name: "football opponent of one name", path: () => opponentPath("football", 8254) },
  { name: "football song 900001", path: () => songPath(900001) },
  { name: "basketball song 900004", path: () => songPath(900004) },
];

const SIZE_20 = "html { font-size: 20px !important; }";

/** What is drawn under the header's disc, which hangs into the page from 75rem: element names. */
function underTheDisc(): string[] {
  const disc = [...document.querySelectorAll("header a")].find(
    (link) =>
      link.checkVisibility({ visibilityProperty: true }) &&
      link.getAttribute("aria-label")?.startsWith("מכביפדיה"),
  );
  if (disc === undefined) return ["no disc"];
  const hole = disc.getBoundingClientRect();
  const under: string[] = [];
  for (const element of document.querySelectorAll("#main-content *")) {
    const draws =
      [...element.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()) ||
      ["img", "svg", "button", "input"].includes(element.localName);
    if (!draws) continue;
    const box = element.getBoundingClientRect();
    const overlaps =
      box.width > 0 &&
      box.left < hole.right &&
      box.right > hole.left &&
      box.top < hole.bottom &&
      box.bottom > hole.top;
    if (overlaps) under.push(`${element.localName}.${element.getAttribute("class")}`);
  }
  return under;
}

const DISC_WIDTHS = [1200, 1280, 1440];

/** A window of the page's own is resized, not opened again: after each resize the layout is given
 * two frames to settle (no fixed sleep). */
async function resize(page: Page, width: number): Promise<void> {
  const { height } = page.viewportSize() ?? { height: 900 };
  await page.setViewportSize({ width, height });
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
}

/** A 20px root font on the open page; `undo()` takes it away again. */
async function bigFont(page: Page): Promise<() => Promise<void>> {
  const style = await page.addStyleTag({ content: SIZE_20 });
  await page.evaluate(() => document.fonts.ready);
  return async () => {
    await style.evaluate((element) => (element as Element).remove());
  };
}

/** What a page has at one width, once open: its sound problems (and what is under the disc, where it
 * hangs into the page), added to `found` under the width. */
async function check(
  page: Page,
  found: Record<string, string[]>,
  label: string,
  what: { sound?: boolean; disc?: boolean; errors?: () => string[] },
): Promise<void> {
  const lines = what.sound ? await problems(page, what.errors ?? (() => [])) : [];
  if (what.disc) {
    for (const name of await page.evaluate(underTheDisc)) lines.push(`under the disc: ${name}`);
  }
  if (lines.length > 0) found[label] = lines;
}

for (const target of TARGETS) {
  test.describe(target.name, () => {
    const smoke = target.smoke ? " @smoke" : "";

    test(`on a phone: sound at 390 and 320, at 320 with a 20px root font, axe at 390${smoke}`, async ({
      browser,
    }) => {
      const { page, close } = await onScreen(browser, 390);
      try {
        const errors = watchErrors(page);
        expect(await open(page, await target.path())).toBe(200);
        const found: Record<string, string[]> = {};
        await check(page, found, "390", { sound: true, errors });
        const seen = errors().length;
        await resize(page, 320);
        await check(page, found, "320", { sound: true });
        const undo = await bigFont(page);
        await check(page, found, "320 at 20px", { sound: true });
        await undo();
        await resize(page, 390);
        const axe = await axeViolations(page, target.axeSkip);
        if (axe.length > 0) found["axe at 390"] = axe;
        const late = [...new Set(errors().slice(seen))];
        if (late.length > 0) found.errors = late;
        expect(found).toEqual({});
      } finally {
        await close();
      }
    });

    test(`on a desktop: sound at 768, 1024, 1280, 1440, at 768 with a 20px root font, nothing under the disc at 1200 to 1440, axe at 1280${target.season === true ? ", also with every section closed" : ""}${smoke}`, async ({
      browser,
    }) => {
      const { page, close } = await onScreen(browser, 768);
      try {
        const errors = watchErrors(page);
        expect(await open(page, await target.path())).toBe(200);
        const found: Record<string, string[]> = {};
        await check(page, found, "768", { sound: true, errors });
        const seen = errors().length;
        const undo = await bigFont(page);
        await check(page, found, "768 at 20px", { sound: true });
        await undo();
        for (const width of [1024, 1200, 1280, 1440]) {
          await resize(page, width);
          await check(page, found, String(width), {
            sound: WIDTHS.includes(width as (typeof WIDTHS)[number]),
            disc: DISC_WIDTHS.includes(width),
          });
        }
        await resize(page, 1280);
        const axe = await axeViolations(page, target.axeSkip);
        if (axe.length > 0) found["axe at 1280"] = axe;
        if (target.season === true) {
          const bars = page.locator('[data-fold][aria-expanded="true"]');
          expect(await bars.count(), "bars to close").toBeGreaterThan(0);
          while ((await bars.count()) > 0) await bars.first().click();
          const closed = await axeViolations(page, target.axeSkip);
          if (closed.length > 0) found["axe at 1280, every section closed"] = closed;
        }
        const late = [...new Set(errors().slice(seen))];
        if (late.length > 0) found.errors = late;
        expect(found).toEqual({});
      } finally {
        await close();
      }
    });
  });
}

test.describe("what the pages carry, on the sample", () => {
  test("a game: breadcrumb, neighbours, links to the next game and to its season @smoke", async ({
    page,
  }) => {
    const detail = await gameDetail("football", 8254);
    await open(page, await gamePath("football", 8254));
    await expect(page.getByRole("navigation", { name: "נתיב ניווט" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "משחקים סמוכים" })).toBeVisible();
    expect(detail.next).not.toBeNull();
    await expect(page.locator(`a[href="/football/games/${detail.next?.id}"]`)).not.toHaveCount(0);
    await expect(page.locator('a[href="/football/seasons/1976-77"]')).not.toHaveCount(0);
  });

  test("a season: hero, shelf, neighbours, the titles of the year @smoke", async ({ page }) => {
    await open(page, "/football/seasons/1976-77");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("עונת 1976/77");
    await expect(page.getByRole("navigation", { name: "עונות סמוכות" }).first()).toBeVisible();
    await expect(page.locator('a[href="/football/seasons/1993-94"]')).not.toHaveCount(0);
    await expect(page.getByText("9 משחקים רשמיים")).toBeVisible();
    await expect(page.getByRole("list", { name: "הישגי העונה" })).toBeVisible();
    // 1976/77 won the league: its mark is on the page, in words.
    await expect(page.getByText("זכייה באליפות").first()).toBeAttached();
    await expect(page.locator('[id^="games-competition-"]')).toHaveCount(2);
  });

  test("a season's shelf: a repeated cup shows its year, a second-tier win reads עליית ליגה, old goals show a star", async ({
    page,
  }) => {
    await open(page, "/football/seasons/1966-68");
    const shelf = page.getByRole("list", { name: "הישגי העונה" });
    await expect(shelf.getByText("גביע המדינה 1966/67")).toBeVisible();
    await expect(shelf.getByText("גביע המדינה 1967/68")).toBeVisible();
    await open(page, "/volleyball/seasons/1972-73");
    await expect(
      page.getByRole("list", { name: "הישגי העונה" }).getByText("עליית ליגה"),
    ).toBeVisible();
    // 1947/48: goals known in 2 of 4 games: a star on a count, and no top scorer
    await open(page, "/football/seasons/1947-48");
    await expect(page.getByText("אין מספיק נתונים כדי לקבוע את מלך השערים.")).toBeVisible();
    await expect(page.getByText("3 שערים*")).toBeVisible();
  });

  test("an unofficial entry of a season stays off its page", async ({ page }) => {
    // 1993/94 won the Leibowitz cup, which is not official: no card, no games, no title.
    await open(page, "/football/seasons/1993-94");
    await expect(page.getByText("גביע לייבו")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "הישגי העונה" })).toBeAttached();
  });

  test("a season's squad: staff card, positions, icons, contents", async ({ page }) => {
    await open(page, "/football/seasons/2021-22");
    await expect(page.getByRole("heading", { name: "הצוות המקצועי" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^התקפה/ })).toBeVisible();
    await expect(page.getByLabel("מתאזרח").first()).toBeAttached();
    await expect(page.getByRole("navigation", { name: "תוכן עניינים" })).toBeAttached();
    await expect(page.locator("#games-international")).toBeAttached();
  });

  test("the songs tile: last, its number is what the songs page it opens lists; no songs, no tile", async ({
    page,
  }) => {
    // Sample: football 1976/77 has 10 songs (basketball's 900004 is not counted), 2021/22 none.
    await open(page, "/football/seasons/1976-77");
    const tiles = page.locator("section[aria-labelledby=collect-heading] li");
    await expect(tiles).toHaveCount(5);
    const tile = tiles.last().locator("a");
    await expect(tile).toContainText("10");
    await expect(tile).toHaveAttribute("href", /\/songs\?.*season=1976-77.*#results/);
    await tile.click();
    await expect(page.locator("#results-title")).toHaveText("10 שירים");
    await open(page, "/football/seasons/2021-22");
    await expect(page.locator("section[aria-labelledby=collect-heading] li")).toHaveCount(4);
  });

  test("a season's collectible tiles end above the squad, and are the contents' first place", async ({
    page,
  }) => {
    await open(page, "/football/seasons/2021-22");
    const collect = page.locator("section[aria-labelledby=collect-heading]");
    await expect(collect.locator("li")).toHaveCount(4);
    // Sample 2021/22: one poster and two tickets, no programme or scarf: 3 items.
    const said = await collect.locator("li").evaluateAll((items) =>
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
      "כרטיסי משחק 2 פריטים",
      "תוכניות משחק (בקרוב)",
      "צעיפי משחק (בקרוב)",
    ]);
    const squad = page.locator("section[aria-labelledby=squad-heading]");
    const above = await Promise.all([collect.boundingBox(), squad.boundingBox()]);
    expect(above[0] && above[1] && above[0].y + above[0].height <= above[1].y).toBe(true);
    const first = page
      .getByRole("navigation", { name: "תוכן עניינים" })
      .locator('a[href^="#"]')
      .first();
    await expect(first).toHaveAttribute("href", "#collect-heading");
  });
});

test("a page answers with its own request ID, a new one on the next view, never the one the client sent @smoke", async ({
  request,
}) => {
  const sent = "3f9c2a1b-5d4e-4f60-8a7b-9c0d1e2f3a4b";
  const first = await request.get("/football/seasons/1976-77", {
    headers: { "x-request-id": sent },
  });
  const second = await request.get("/football/seasons/1976-77");
  const ids = [first, second].map((response) => response.headers()["x-request-id"]);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  expect(ids[0]).not.toBe(sent);
  expect(ids[1]).not.toBe(ids[0]);
});

test("a song with a long name wraps its title across the header's disc, so the disc check has a text to catch", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 1280);
  try {
    await open(page, await songPath(900004));
    const found = await page.evaluate(() => {
      const disc = [...document.querySelectorAll("header a")].find(
        (link) =>
          link.checkVisibility({ visibilityProperty: true }) &&
          link.getAttribute("aria-label")?.startsWith("מכביפדיה"),
      );
      const title = document.querySelector("#main-content h1");
      if (!disc || !title) return null;
      const hole = disc.getBoundingClientRect();
      const box = title.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(title);
      return {
        lines: new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size,
        spans: box.left <= hole.left && box.right >= hole.right,
      };
    });
    expect(found).not.toBeNull();
    expect(found?.spans, "the title's box spans the disc's width").toBe(true);
    expect(found?.lines, "the long title wraps").toBeGreaterThan(1);
  } finally {
    await close();
  }
});

test.describe("the whole card or cell is the name's link", () => {
  /** A press near the far bottom corner of a box, well away from the name. */
  const corner = async (target: Locator) => {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (box === null) throw new Error("not drawn");
    await target.page().mouse.click(box.x + 6, box.y + box.height - 6);
  };
  /** What a press at the middle of each footnote's number inside `scope` would land on: itself. */
  const notesOnTop = (scope: Locator) =>
    scope.locator('[id^="note-ref-"]').evaluateAll((marks) =>
      marks.map((mark) => {
        mark.scrollIntoView({ block: "center", behavior: "instant" });
        const box = mark.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return hit === mark;
      }),
    );

  test("a squad card opens its player's page from any point of it; a note's number stays pressable", async ({
    page,
  }) => {
    await open(page, "/football/seasons/1976-77");
    const squad = page.locator("section[aria-labelledby=squad-heading]");
    const notes = await notesOnTop(squad);
    expect(notes.length).toBeGreaterThan(0);
    expect(notes).not.toContain(false);
    await corner(squad.locator('li:has(a[href^="/players/"])').first());
    await expect(page).toHaveURL(/\/players\/\d+$/);
  });

  test("a lineup's name cell opens the player's page from its edge", async ({ page }) => {
    await open(page, await gamePath("football", 8254));
    const cell = page.locator('tbody th[scope="row"]:has(a[href^="/players/"])').first();
    await corner(cell);
    await expect(page).toHaveURL(/\/players\/\d+$/);
  });
});

test.describe("season links", () => {
  test("a titles card's seasons have room for a finger (44px) or a mouse (24px), none over another", async ({
    page,
  }) => {
    for (const [width, least] of [
      [390, 44],
      [1280, 24],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, await playerPath("football", 8254, "חלוץ"));
      const links = page.locator('p[class*="seasons"] a').filter({
        visible: true,
      });
      const boxes = await links.evaluateAll((all) =>
        all.map((link) => link.getBoundingClientRect().toJSON()),
      );
      expect(boxes.length, `at ${width}`).toBeGreaterThan(0);
      for (const [at, box] of boxes.entries()) {
        expect(Math.min(box.width, box.height), `at ${width}`).toBeGreaterThanOrEqual(least);
        for (const other of boxes.slice(at + 1)) {
          const apart =
            box.right <= other.left + 0.5 ||
            other.right <= box.left + 0.5 ||
            box.bottom <= other.top + 0.5 ||
            other.bottom <= box.top + 0.5;
          expect(apart, `at ${width}`).toBe(true);
        }
      }
    }
  });

  test("an opponent's games table: the whole season cell opens the season", async ({ page }) => {
    await open(page, await opponentPath("football", 8255));
    const cell = page.locator("td:has(a[href*='/seasons/'])").first();
    await cell.scrollIntoViewIfNeeded();
    const box = await cell.boundingBox();
    if (box === null) throw new Error("not drawn");
    await page.mouse.click(box.x + 4, box.y + box.height - 4);
    await expect(page).toHaveURL(/\/seasons\//);
  });
});

test.describe("the boxes of a season's hero", () => {
  test("a box opens the games section, though closed, on its competition's tab", async ({
    page,
  }) => {
    await open(page, "/football/seasons/2021-22");
    const games = page.locator("section[aria-labelledby=games-heading]");
    await games.locator("[data-fold]").click();
    await expect(games).toHaveAttribute("data-closed", "");
    const box = page
      .getByRole("list", { name: "הישגי העונה" })
      .locator('a[href="#games-other"]')
      .first();
    await box.click();
    await expect(games).not.toHaveAttribute("data-closed", "");
    await expect(page.locator("#games-other")).toBeVisible();
    await expect(page.locator("#games-heading")).toBeFocused();
    // The address is left alone, so Back does not stop on the page.
    expect(page.url()).not.toContain("#");
    expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
  });

  test("six boxes never leave one alone on a row", async ({ page }) => {
    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, "/football/seasons/2021-22");
      const shelf = page.getByRole("list", { name: "הישגי העונה" });
      // The sample has no season of six competitions: boxes are copied up to six.
      const rows = await shelf.evaluate((list) => {
        while (list.children.length < 6) list.append(list.children[0]?.cloneNode(true) as Node);
        const tops = [...list.children].map((item) => item.getBoundingClientRect().top);
        return [...new Set(tops)].map((top) => tops.filter((other) => other === top).length);
      });
      expect(rows, `at ${width}`).toEqual([3, 3]);
    }
  });
});
