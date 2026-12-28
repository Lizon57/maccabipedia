// What every page of the site must be, whatever it shows (T17): answers 200, no error and no
// failed request, no sideways scroll to either side, one visible h1, no dead `#` link.
import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page } from "@playwright/test";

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

/** Runs in the page. Sideways overflow in RTL goes to the left: both sides count. */
function readFacts() {
  const root = document.documentElement;
  const visibleH1 = [...document.querySelectorAll("h1")].filter((h1) => h1.checkVisibility());
  let widest = "";
  if (root.scrollWidth > root.clientWidth) {
    let most = 0;
    for (const element of document.querySelectorAll("body *")) {
      const box = element.getBoundingClientRect();
      const over = Math.max(-box.left, box.right - root.clientWidth);
      if (box.width > 0 && over > most) {
        most = over;
        widest = `${element.localName}.${element.getAttribute("class") ?? ""}`;
      }
    }
  }
  return {
    scrollWidth: root.scrollWidth,
    clientWidth: root.clientWidth,
    headings: visibleH1.length,
    deadLinks: document.querySelectorAll('a[href="#"]').length,
    widest,
  };
}

/** Collects the page's errors from now on; call before `goto`. */
export function watchErrors(page: Page): () => string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`error: ${error.message}`));
  page.on("console", (message) => {
    // A failed load is reported below with its address, which this line lacks.
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      errors.push(`console: ${message.text()}`);
    }
  });
  page.on("requestfailed", (request) =>
    errors.push(`failed: ${request.url()} ${request.failure()?.errorText}`),
  );
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  return () => errors;
}

/** The problems of the page as it is open now, as lines; none is a sound page. */
export async function problems(page: Page, errors: () => string[]): Promise<string[]> {
  const facts = await page.evaluate(readFacts);
  const lines = [...errors()];
  if (facts.scrollWidth > facts.clientWidth) {
    const by = facts.scrollWidth - facts.clientWidth;
    lines.push(`scrolls sideways by ${by}px: ${facts.widest}`);
  }
  if (facts.headings !== 1) lines.push(`${facts.headings} visible h1, expected 1`);
  if (facts.deadLinks > 0) lines.push(`${facts.deadLinks} links to "#"`);
  return lines;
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
  const builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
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
const PHONE_BELOW = 768;

/** A page of its own at a width: a phone below 768 (touch, no scrollbar taking room). Close the
 * returned context when done. */
export async function onScreen(
  browser: Browser,
  width: number,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const phone = width < PHONE_BELOW;
  const context = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
  });
  return { page: await context.newPage(), close: () => context.close() };
}
