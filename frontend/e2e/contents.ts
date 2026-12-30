// Driving the page's table of contents (T38): lines in the page's margin with a mouse on a wide
// window, a bar under the header everywhere else. Both are one `<nav>`; the CSS shows one.
import { expect, type Locator, type Page } from "@playwright/test";
import { frames } from "./sound";

export const toc = (page: Page): Locator => page.getByRole("navigation", { name: "תוכן עניינים" });

/** The middle of an element, once it stands still and is what a press there reaches: the header
 * uncovers the bar, and moves the lines, a moment after the page scrolled. */
export async function restingPoint(page: Page, target: Locator): Promise<{ x: number; y: number }> {
  let at = { x: 0, y: 0 };
  await expect
    .poll(
      async () => {
        const first = await target.boundingBox();
        await frames(page);
        const box = await target.boundingBox();
        if (box === null || first === null || box.x !== first.x || box.y !== first.y) return false;
        at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        return await target.evaluate((element, point) => {
          const hit = document.elementFromPoint(point.x, point.y);
          return hit !== null && element.contains(hit);
        }, at);
      },
      { message: "the element to be pressable" },
    )
    .toBe(true);
  return at;
}

/** Press an element by coordinates, as a reader does (Playwright's own press would scroll the page
 * back and unstick the bar). */
export async function press(page: Page, target: Locator, touch = false): Promise<void> {
  const at = await restingPoint(page, target);
  if (touch) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
}

/** Scroll to the first section, where the bar has stuck under the header. */
export async function stickBar(page: Page): Promise<void> {
  await page.evaluate(() => {
    const first = document.querySelector("main h2");
    window.scrollTo(0, (first?.getBoundingClientRect().top ?? 0) + window.scrollY);
  });
  await expect(toc(page)).toHaveAttribute("data-stuck", /.+/);
}

/** Where a place lands: its top edge, and what is on top of it there (null: nothing of the header
 * or the contents bar covers it). Hit-tested, because the header's box is not what shows of it. */
export async function landing(
  page: Page,
  id: string,
): Promise<{
  top: number;
  covered: boolean;
  height: number;
  hit: string;
  /** Pixels between the header (and the contents bar under it) and the place. */
  gap: number;
  /** The page cannot scroll further: the place may sit lower than the top. */
  atEnd: boolean;
}> {
  return await page.evaluate((target) => {
    const place = document.getElementById(target);
    if (place === null) throw new Error(`no #${target}`);
    const box = place.getBoundingClientRect();
    const hit = document.elementFromPoint(
      Math.min(Math.max(box.left + box.width / 2, 0), window.innerWidth - 1),
      Math.max(box.top + 2, 0),
    );
    // The lowest pixel of the column, above the place, that the header or the bar draws.
    const x = Math.min(Math.max(box.left + box.width / 2, 0), window.innerWidth - 1);
    let covered = 0;
    for (let y = 0; y < Math.min(box.top, window.innerHeight); y++) {
      if (document.elementFromPoint(x, y)?.closest("header, nav") != null) covered = y + 1;
    }
    return {
      gap: box.top - covered,
      atEnd: window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 1,
      top: box.top,
      // Only the header and the contents bar can cover it: a heading may be a 1px line that
      // takes no press at all, so what is at its edge need not be the heading itself.
      covered: hit === null || hit.closest("header, nav") !== null,
      height: window.innerHeight,
      hit: hit === null ? "nothing" : `${hit.localName}.${hit.className}`,
    };
  }, id);
}

/** The entries of the contents (the addresses they jump to), without the way back to the top:
 * the lines when the margin shows them, else the ones in the bar's list. */
export async function entries(page: Page): Promise<string[]> {
  const lines = toc(page).locator('a[href^="#"]:visible');
  const all = (await lines.count()) > 0 ? lines : toc(page).locator('details a[href^="#"]');
  const hrefs = await all.evaluateAll((links) =>
    links
      .filter((link) => !link.textContent?.includes("לראש העמוד"))
      .map((link) => link.getAttribute("href") ?? ""),
  );
  return [...new Set(hrefs)];
}

/** Jump to an entry as a reader does: a line when the margin shows them, else through the bar. */
export async function jump(page: Page, href: string, touch = false): Promise<void> {
  const lines = toc(page).locator(`a[href="${href}"]:visible`);
  if ((await lines.count()) > 0) {
    // The lines start where the page's margin does, below the first screen: with many parts the
    // last one is under the window's edge until the reader scrolls a little (T79).
    await lines.first().evaluate((line) => {
      const room = line.getBoundingClientRect().bottom - window.innerHeight;
      if (room > 0) window.scrollBy(0, room + 40);
    });
    await press(page, lines.first(), touch);
    return;
  }
  await stickBar(page);
  const bar = toc(page).locator("details").first();
  if (!(await bar.evaluate((details) => (details as HTMLDetailsElement).open))) {
    await press(page, bar.locator("summary").first(), touch);
  }
  await expect(bar).toHaveAttribute("open", "");
  const link = toc(page).locator(`details a[href="${href}"]`);
  const part = link.locator("xpath=ancestor::details[1]");
  if (!(await part.evaluate((details) => (details as HTMLDetailsElement).open))) {
    // Its part is folded in the list: open that part first.
    await press(page, part.locator("summary").first(), touch);
    await expect(part).toHaveAttribute("open", "");
  }
  await expect(link).toBeVisible();
  await press(page, link, touch);
}
