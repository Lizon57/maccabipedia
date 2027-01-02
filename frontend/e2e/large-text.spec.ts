import { type Browser, expect, type Page, test } from "@playwright/test";
import { open, problems, screenOptions, watchErrors } from "./sound";
import { TARGETS as PAGES } from "./targets";

// A reader who raised the browser's own font size (T27): the text grows everywhere, the header
// rows and the hero keep their boxes, and nothing scrolls sideways. The setting is the browser's
// (CDP `Page.setFontSizes`): `html { font-size }` in a page would not move `@media`, which
// follows it, so at 200% a 1280px window gets the phone header and the phone layout.

const NORMAL = 16;
const LARGE = 32;
const WIDTHS = [390, 1280] as const;
// At 32px the phone layout holds up to 1536px (48rem), so the normal size to compare with is the phone's.
const PHONE = 390;

const TARGETS = PAGES.filter((target) => target.largeText !== undefined);

/** A page of its own at a width with the browser's font size set. */
async function onPage(browser: Browser, width: number, font: number) {
  const context = await browser.newContext(screenOptions(width));
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Page.enable");
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: font, fixed: (font * 13) / 16 } });
  return { page, close: () => context.close() };
}

/** Runs in the page: what the header and the first section (the hero) cut off. Only a box that
 * clips (`overflow: hidden | clip`) can cut text: a box that scrolls, or shows its overflow, cuts
 * nothing. */
function cutOff(): string[] {
  const cut: string[] = [];
  const clips = (value: string) => value === "hidden" || value === "clip";
  const scope = "#main-content > section:first-of-type";
  for (const element of document.querySelectorAll(`header *, ${scope}, ${scope} *`)) {
    if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const style = getComputedStyle(element);
    if (element.getBoundingClientRect().width <= 1) continue;
    const name = `${element.localName}.${element.getAttribute("class") ?? ""}`;
    if (clips(style.overflowY) && element.scrollHeight > element.clientHeight + 1) {
      cut.push(`${name}: high ${element.scrollHeight} > ${element.clientHeight}`);
    }
    if (clips(style.overflowX) && element.scrollWidth > element.clientWidth + 1) {
      cut.push(`${name}: wide ${element.scrollWidth} > ${element.clientWidth}`);
    }
  }
  return cut;
}

/** Runs in the page: the site's name and the sport chips stay inside the header's rows (the name in
 * the first, the chips under it, all inside the header). */
function headerFits(): string[] {
  const lines: string[] = [];
  const header = document.querySelector("header");
  if (header === null) return ["no header"];
  const frame = header.getBoundingClientRect();
  const visible = (e: Element) => e.checkVisibility({ visibilityProperty: true });
  const name = [...header.querySelectorAll("span")].find(
    (e) => visible(e) && e.textContent?.trim() === "מכביפדיה",
  );
  const chips = [...header.querySelectorAll("span")].filter(
    (e) => visible(e) && ["כדורגל", "כדורסל", "כדורעף"].includes(e.textContent?.trim() ?? ""),
  );
  if (name === undefined || chips.length !== 3) return ["no site name or no chips"];
  const top = name.getBoundingClientRect();
  if (top.top < frame.top - 1) lines.push("the name starts above the header");
  for (const chip of chips) {
    const box = chip.getBoundingClientRect();
    if (box.bottom > frame.bottom + 1) lines.push(`chip ${chip.textContent} leaves the header`);
    if (box.left < -1 || box.right > innerWidth + 1)
      lines.push(`chip ${chip.textContent} leaves the window`);
    if (box.top < top.bottom - 1) lines.push(`chip ${chip.textContent} under the name`);
  }
  return lines;
}

/** Runs in the page: each row of the open menu holds its text, and the menu has no sideways scroll. */
function menuFits(): string[] {
  const lines: string[] = [];
  const nav = document.querySelector("header nav");
  if (nav === null) return ["no menu"];
  if (nav.scrollWidth > nav.clientWidth + 1)
    lines.push(`menu scrolls sideways ${nav.scrollWidth - nav.clientWidth}px`);
  for (const row of nav.querySelectorAll("summary, a, b, h2, h3")) {
    if (!row.checkVisibility({ visibilityProperty: true }) || !row.textContent?.trim()) continue;
    const text = document.createRange();
    text.selectNodeContents(row);
    const [box, line] = [row.getBoundingClientRect(), text.getBoundingClientRect()];
    if (line.top < box.top - 1 || line.bottom > box.bottom + 1) {
      lines.push(
        `"${row.textContent.trim()}" is taller than its row (${Math.round(line.height)} > ${Math.round(box.height)})`,
      );
    }
  }
  return lines;
}

/** Runs in the page: the size of a game's team names and score. */
function gameSizes(): { names: number; score: number } {
  const row = document.querySelector("#main-content h1 + div");
  const size = (e: Element | null | undefined) =>
    e ? Number.parseFloat(getComputedStyle(e).fontSize) : 0;
  // The row's children in order: home team, score, away team, result.
  return {
    names: size(row?.children[0]?.querySelector("p")),
    score: size(row?.children[1]?.querySelector("p")),
  };
}

/** Runs in the page: the size of the first visible h1, and of the phone menu's first row. */
function sizes(): { title: number; menuRow: number } {
  const size = (element: Element | null | undefined) =>
    element ? Number.parseFloat(getComputedStyle(element).fontSize) : 0;
  const h1 = [...document.querySelectorAll("h1")].find((e) => e.checkVisibility());
  const row = document.querySelector("header nav :is(summary, a)");
  return { title: size(h1), menuRow: size(row) };
}

for (const width of WIDTHS) {
  test.describe(`browser font ${LARGE}px, window ${width}px`, () => {
    for (const target of TARGETS) {
      test(`${target.name}: no sideways scroll, nothing cut off, titles grow`, async ({
        browser,
      }) => {
        const path = await target.path();
        const small = await onPage(browser, PHONE, NORMAL);
        await open(small.page, path);
        const before = await small.page.evaluate(sizes);
        const beforeGame = await small.page.evaluate(gameSizes);
        await small.close();

        const large = await onPage(browser, width, LARGE);
        const errors = watchErrors(large.page);
        await open(large.page, path);
        expect(await problems(large.page, errors)).toEqual([]);
        expect(await large.page.evaluate(cutOff)).toEqual([]);
        expect(await large.page.evaluate(headerFits)).toEqual([]);
        // The game's `<h1>` is read aloud only; its visible title is the team names and the score.
        if (target.largeText === "score") {
          const after = await large.page.evaluate(gameSizes);
          expect(after.names).toBeGreaterThanOrEqual(beforeGame.names * 1.5);
          expect(after.score).toBeGreaterThanOrEqual(beforeGame.score * 1.5);
        } else {
          expect((await large.page.evaluate(sizes)).title).toBeGreaterThanOrEqual(
            before.title * 1.5,
          );
        }
        await large.close();
      });
    }

    test("the open menu grows, stays whole and holds the page", async ({ browser }) => {
      const small = await onPage(browser, PHONE, NORMAL);
      await open(small.page, "/");
      const before = await small.page.evaluate(sizes);
      await small.close();

      const { page, close } = await onPage(browser, width, LARGE);
      const errors = watchErrors(page);
      await open(page, "/");
      await openMenu(page);
      expect((await page.evaluate(sizes)).menuRow).toBeGreaterThanOrEqual(before.menuRow * 1.5);
      expect(await problems(page, errors)).toEqual([]);
      expect(await page.evaluate(cutOff)).toEqual([]);
      expect(await page.evaluate(menuFits)).toEqual([]);
      expect(await page.evaluate(headerFits)).toEqual([]);
      await close();
    });
  });
}

// A reader who enlarges the text alone (an add-on, a style of one's own): `@media` does not move,
// so the phone header keeps its icons and its three chips need their room (T190).
test("the text alone at 200% on a phone: no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: PHONE, height: 844 });
  await open(page, "/seasons");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  expect(await page.evaluate(headerFits)).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
});

async function openMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: "פתיחת התפריט" }).click();
  await expect(page.getByRole("button", { name: "סגירת התפריט" })).toBeVisible();
}
