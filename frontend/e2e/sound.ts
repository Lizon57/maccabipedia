// What every page of the site must be, whatever it shows (T17): answers 200 and is sound by the
// rules of `scripts/sound-page.mjs`, which `page-check.mjs` checks too.
import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page } from "@playwright/test";
import {
  AXE_TAGS,
  factLines,
  readFacts,
  screenOptions,
  sidewaysOverflow,
  watchErrors,
} from "../scripts/sound-page.mjs";

export { screenOptions, watchErrors };

/** The two screens of a test with no reason for a size of its own. */
export const PHONE = screenOptions(390).viewport;
export const DESKTOP = screenOptions(1280).viewport;

/** By how many pixels the page scrolls sideways, as it is now (0: it does not). */
export const sideways = (page: Page): Promise<number> => page.evaluate(sidewaysOverflow);

/** Wait until the page's scripts run (`data-hydrated`, set by the header): a click before that
 * does nothing. Then wait for the fonts, so boxes are measured after the text has its shape. */
export async function ready(page: Page): Promise<void> {
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready);
}

/** Wait for two animation frames of the page: what it scheduled for the next frame (a kept scroll
 * place, a state applied) is done. */
export async function frames(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

/** Open a page in a state you can click: hydrated, fonts loaded. Returns the response status. */
export async function open(page: Page, path: string): Promise<number> {
  const response = await page.goto(path);
  await ready(page);
  return response?.status() ?? 0;
}

/** The problems of the page as it is open now, as lines; none is a sound page. */
export async function problems(page: Page, errors: () => string[]): Promise<string[]> {
  const facts = await page.evaluate(readFacts);
  return [...errors(), ...factLines(facts)];
}

/** Open a page and expect it sound. `viewport` and the like are the test's own business. */
export async function expectSound(page: Page, path: string): Promise<void> {
  const errors = watchErrors(page);
  expect(await open(page, path)).toBe(200);
  expect(await problems(page, errors)).toEqual([]);
}

/** `known`: a rule that a known finding of the site breaks, and the text of the HTML of the nodes it
 * may break it on: the rule still guards every other node. */
export type KnownFinding = { rule: string; htmlIncludes: string };

/** Wait until the page is still: two frames in a row with no running animation. Two, so a scroll event
 * has reached the header and React has drawn; no animation, because axe would read the colour of a
 * header or a menu half changed. */
async function stillPage(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        let calm = 0;
        const frame = () => {
          const running = document.getAnimations().some((a) => a.playState === "running");
          calm = running ? 0 : calm + 1;
          if (calm >= 2) done();
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
  );
}

/** The unbuilt menu entries ("(בקרוב)") are disabled text, held to 3:1 by design (D71); a page
 * behind them that axe can read the colour of shows it. */
export const UNBUILT_ENTRIES = ["<bdi>מכבימדיה</bdi>"].map((htmlIncludes) => ({
  rule: "color-contrast",
  htmlIncludes,
}));

/** axe, WCAG 2.1 A and AA, on the page as it is open now, once it is still: a line per violated rule. */
export async function axeViolations(
  page: Page,
  known: KnownFinding[] = [],
  only?: string,
): Promise<string[]> {
  await stillPage(page);
  const builder = new AxeBuilder({ page }).withTags(AXE_TAGS);
  const { violations } = await (only === undefined ? builder : builder.include(only)).analyze();
  const lines: string[] = [];
  for (const v of violations) {
    const skip = known.filter((finding) => finding.rule === v.id);
    const nodes = v.nodes.filter(
      (n) => !skip.some((finding) => n.html.includes(finding.htmlIncludes)),
    );
    if (nodes.length > 0)
      lines.push(`${v.id}: ${nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  }
  return lines;
}

/** Wait until the page has stopped scrolling (smooth jumps, restored places). */
export async function settled(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        let last = Number.NaN;
        let still = 0;
        const frame = () => {
          still = window.scrollY === last ? still + 1 : 0;
          last = window.scrollY;
          if (still >= 8) done();
          else requestAnimationFrame(frame);
        };
        frame();
      }),
  );
}

/** Scroll down by the mouse wheel, the way a reader does (the header answers real scrolling). */
export async function wheel(page: Page, deltaY: number): Promise<void> {
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, deltaY);
  await settled(page);
}

/** The widths the site is checked at; under 768 a page is opened as on a phone (D80). */
export const WIDTHS = [320, 390, 768, 1024, 1280, 1440] as const;

/** A page of its own at a width, as `screenOptions` says. Close the returned context when done. */
export async function onScreen(
  browser: Browser,
  width: number,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext(screenOptions(width));
  return { page: await context.newPage(), close: () => context.close() };
}
