import { expect, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { frames, onScreen, open } from "./sound";
import { TARGETS } from "./targets";

// Where the keyboard is can be seen (T142): every kind of link, button and scroll box of a page is
// focused, and enough pixels at its edge must change by 3:1 or more, whatever it stands on. A picture
// is compared only with the same place a moment later, without the focus.

const CONTRAST = 3;
/** Of the length of its edge, in pixels: half of a thin line all round. A ring is 3px and more, so
 * one that a scroll box cuts on two sides still passes. */
const ENOUGH = 0.5;
const ROOM = 10; // round the element: the ring outside it

type Kind = { index: number; name: string };
type Box = { x: number; y: number; width: number; height: number };

/** Runs in the page: keeps one element of each kind (its classes, its state and what it stands in) in
 * `scope` that is seen and that Tab stops at. */
function kinds(scope: string): Kind[] {
  const seen = new Set<string>();
  const found: Element[] = [];
  for (const element of document.querySelectorAll<HTMLElement>(
    `${scope} :is(a[href], button:enabled, summary, input:enabled, select:enabled, [tabindex="0"])`,
  )) {
    if (element.tabIndex < 0 || element.getBoundingClientRect().width < 2) continue;
    if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const kind = [
      element.localName,
      element.className,
      element.parentElement?.className,
      element.closest("section, nav, [popover]")?.className,
      element.getAttribute("aria-current") ?? element.getAttribute("aria-selected"),
    ].join("|");
    if (seen.has(kind)) continue;
    seen.add(kind);
    found.push(element);
  }
  (window as unknown as { kept: Element[] }).kept = found;
  return found.map((element, index) => ({
    index,
    name: `${element.localName}.${element.className} "${(element.getAttribute("aria-label") ?? element.textContent ?? "").trim().slice(0, 30)}"`,
  }));
}

/** Runs in the page: how many pixels of two pictures differ by `least`:1 or more. */
async function changed([one, other, least]: [string, string, number]): Promise<number> {
  const pixels = async (png: string) => {
    const bytes = Uint8Array.from(atob(png), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
    if (canvas === null) throw new Error("no canvas");
    canvas.drawImage(bitmap, 0, 0);
    return canvas.getImageData(0, 0, bitmap.width, bitmap.height).data;
  };
  const light = (value = 0) =>
    value <= 10 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
  const luminance = (data: Uint8ClampedArray, at: number) =>
    0.2126 * light(data[at]) + 0.7152 * light(data[at + 1]) + 0.0722 * light(data[at + 2]);
  const [a, b] = [await pixels(one), await pixels(other)];
  let count = 0;
  for (let at = 0; at < a.length; at += 4) {
    if (a[at] === b[at] && a[at + 1] === b[at + 1] && a[at + 2] === b[at + 2]) continue;
    const [x, y] = [luminance(a, at) + 0.05, luminance(b, at) + 0.05];
    if (Math.max(x, y) / Math.min(x, y) >= least) count++;
  }
  return count;
}

/** An element that is there only for a place of the page (a phone's footnote button, while a note is
 * on the screen) left when the ones before it were focused and scrolled the page: back at the top,
 * where the kinds were kept, it comes again, a new element. True once it did. */
async function comesBack(page: Page, index: number): Promise<boolean> {
  const gone = await page.evaluate((at) => {
    const left = (window as unknown as { kept: HTMLElement[] }).kept[at]?.isConnected === false;
    if (left) window.scrollTo(0, 0);
    return left;
  }, index);
  if (!gone) return false;
  return page
    .waitForFunction(
      (at) => {
        const { kept } = window as unknown as { kept: HTMLElement[] };
        const old = kept[at];
        const again = [...document.querySelectorAll<HTMLElement>(old?.localName ?? "none")].find(
          (element) => element.className === old?.className && element.checkVisibility(),
        );
        if (again !== undefined) kept[at] = again;
        return again !== undefined;
      },
      index,
      { timeout: 3000 },
    )
    .then(
      () => true,
      () => false,
    );
}

/** The kinds in `scope` whose focus cannot be seen, with how much of their edge changes. */
async function unseen(page: Page, scope: string): Promise<string[]> {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await page.addStyleTag({
    content:
      "*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }",
  });
  // A key first: a focus by script then shows as one by the keyboard.
  await page.keyboard.press("Tab");
  const found = await page.evaluate(kinds, scope);
  expect(found.length).toBeGreaterThan(0);
  const lines: string[] = [];
  for (const { index, name } of found) {
    const focus = () =>
      page.evaluate((at): Box | null => {
        const element = (window as unknown as { kept: HTMLElement[] }).kept[at];
        element?.focus();
        if (element === undefined || document.activeElement !== element) return null;
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      }, index);
    const box = (await focus()) ?? ((await comesBack(page, index)) ? await focus() : null);
    if (box === null) {
      lines.push(`${name}: takes no focus`);
      continue;
    }
    const left = Math.max(0, box.x - ROOM);
    const top = Math.max(0, box.y - ROOM);
    const clip = {
      x: left,
      y: top,
      width: Math.min(width, box.x + box.width + ROOM) - left,
      height: Math.min(height, box.y + box.height + ROOM) - top,
    };
    const edge = 2 * (Math.min(box.width, width) + Math.min(box.height, height));
    // Round the element first; the whole window when the ring is not its own but its card's.
    let share = 0;
    for (const area of [clip, { x: 0, y: 0, width, height }]) {
      if (area.width < 1 || area.height < 1) continue;
      await page.evaluate(
        (at) => (window as unknown as { kept: HTMLElement[] }).kept[at]?.focus(),
        index,
      );
      await frames(page);
      const on = await page.screenshot({ clip: area });
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await frames(page);
      const off = await page.screenshot({ clip: area });
      const count = await page.evaluate(changed, [
        on.toString("base64"),
        off.toString("base64"),
        CONTRAST,
      ] as [string, string, number]);
      share = count / edge;
      if (share >= ENOUGH) break;
    }
    if (share < ENOUGH) lines.push(`${name}: ${share.toFixed(2)} of its edge`);
  }
  return lines;
}

for (const width of [390, 1280]) {
  test.describe(`keyboard focus shows at ${width}`, () => {
    // On a desktop one page of each kind, the ones of `large-text.spec.ts`: the rest repeat its blocks.
    for (const target of TARGETS.filter((page) => width === 390 || page.largeText !== undefined)) {
      test(target.name, async ({ browser }) => {
        const { page, close } = await onScreen(browser, width);
        // A portal's banner stands still: a slide that turns would count as a ring.
        await page.emulateMedia({ reducedMotion: "reduce" });
        await open(page, await target.path());
        expect(await unseen(page, "#main-content")).toEqual([]);
        await close();
      });
    }

    test("the header with its menu open", async ({ browser }) => {
      const { page, close } = await onScreen(browser, width);
      await open(page, "/");
      if (width === 390) await page.getByRole("button", { name: "פתיחת התפריט" }).click();
      else await page.locator("header nav summary").first().click();
      expect(await unseen(page, "header")).toEqual([]);
      await close();
    });
  });
}

test("keyboard focus shows on a chosen decade", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 1280);
  await open(page, "/players?tab=all&decade=1940");
  expect(await unseen(page, "#filter-panel ul:has([aria-current])")).toEqual([]);
  await close();
});

test("keyboard focus shows in a phone's open contents list", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 390);
  await open(page, SAMPLE.newest);
  const contents = page.locator("nav[aria-label='תוכן עניינים']:has(summary)");
  await contents.evaluate((nav) => {
    for (const details of nav.querySelectorAll("details")) details.open = true;
  });
  expect(await unseen(page, "nav[aria-label='תוכן עניינים']:has(summary)")).toEqual([]);
  await close();
});
