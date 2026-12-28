// What makes a page sound, for the two that look at pages in a browser: the browser tests
// (`e2e/sound.ts`) and `page-check.mjs`. A rule added here is checked by both (T128).

/** Below this width a page is opened as on a phone (the content's switch, D80). */
export const PHONE_BELOW = 768;

/** axe: WCAG 2.1, A and AA. */
export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/** The context options of a window of a width: a phone below 768 (touch, no scrollbar taking room). */
export function screenOptions(width) {
  const phone = width < PHONE_BELOW;
  return { viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone };
}

/** Collects the page's errors and failed requests from now on; call before `goto`, one page per
 * watch (leaving a page cancels its requests). `ownStatus`: the caller checks the status of the
 * page's own answer itself, so a 404 or 503 it asked for is not an error. */
export function watchErrors(page, { ownStatus = false } = {}) {
  const errors = [];
  const add = (line) => errors.push(line.slice(0, 300));
  page.on("pageerror", (error) => add(`error: ${error.message.split("\n")[0]}`));
  page.on("console", (message) => {
    // A failed load is reported below with its address, which this line lacks.
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      add(`console: ${message.text()}`);
    }
  });
  page.on("requestfailed", (request) =>
    add(`failed: ${request.url()} ${request.failure()?.errorText}`),
  );
  page.on("response", (response) => {
    if (response.status() < 400) return;
    if (ownStatus && response.request().resourceType() === "document") return;
    add(`${response.status()} ${response.url()}`);
  });
  return () => errors;
}

/** Runs in the page: by how many pixels it scrolls sideways (0 when it does not). */
export function sidewaysOverflow() {
  const root = document.documentElement;
  return Math.max(0, root.scrollWidth - root.clientWidth);
}

/** Runs in the page, so it stands alone. Sideways overflow in RTL goes to the left: both sides
 * count. `widest` names the element that sticks out most, when the page scrolls. */
export function readFacts() {
  const root = document.documentElement;
  const over = root.scrollWidth - root.clientWidth;
  let widest = "";
  if (over > 0) {
    let most = 0;
    for (const element of document.querySelectorAll("body *")) {
      const box = element.getBoundingClientRect();
      const out = Math.max(-box.left, box.right - root.clientWidth);
      if (box.width > 0 && out > most) {
        most = out;
        widest = `${element.localName}.${element.getAttribute("class") ?? ""}`;
      }
    }
  }
  const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
  return {
    over: Math.max(0, over),
    widest,
    headings: [...document.querySelectorAll("h1")].filter((h1) => h1.checkVisibility()).length,
    repeatedIds: [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))],
    deadLinks: document.querySelectorAll('a[href="#"]').length,
  };
}

/** The problems a page's facts show, as lines; none is a sound page. */
export function factLines({ over, widest, headings, repeatedIds, deadLinks }) {
  const lines = [];
  if (over > 0) lines.push(`scrolls sideways by ${over}px${widest ? `: ${widest}` : ""}`);
  if (headings !== 1) lines.push(`${headings} visible h1, expected 1`);
  if (repeatedIds.length > 0) lines.push(`repeated ids: ${repeatedIds.join(", ")}`);
  if (deadLinks > 0) lines.push(`${deadLinks} links to "#"`);
  return lines;
}
