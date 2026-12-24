import { expect, test } from "@playwright/test";
import { gamePath } from "./sample";
import { onScreen, open } from "./sound";

// The football timeline of game 8254: six goals. Each event is a button; its card is drawn
// only while open (press) or hovered, and is moved so that it is whole inside the strip.
const BUTTONS = /^דקה/;

/** Where an event's card is, as boxes; `null` when it has no box (closed). */
async function cardBox(page: import("@playwright/test").Page, index: number) {
  return page.evaluate((i) => {
    const button = [...document.querySelectorAll("button")].filter((b) =>
      (b.getAttribute("aria-label") ?? "").startsWith("דקה"),
    )[i];
    const card = button?.parentElement?.querySelector<HTMLElement>("[data-event-card]");
    const strip = button?.closest("section");
    if (!card || !strip) return null;
    const box = card.getBoundingClientRect();
    const view = strip.getBoundingClientRect();
    return {
      display: getComputedStyle(card).display,
      width: box.width,
      height: box.height,
      left: box.left,
      right: box.right,
      top: box.top,
      bottom: box.bottom,
      viewLeft: Math.max(view.left, 0),
      viewRight: Math.min(view.right, document.documentElement.clientWidth),
      viewTop: view.top,
      viewBottom: view.top + strip.clientHeight,
    };
  }, index);
}

for (const [width, touch] of [
  [390, true],
  [900, false],
] as const) {
  test.describe(`a timeline event card at ${width}`, () => {
    test("opens by a press, whole inside the strip, and closes by Escape with focus kept", async ({
      browser,
    }) => {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, await gamePath("football", 8254));
        const buttons = page.getByRole("button", { name: BUTTONS });
        const count = await buttons.count();
        expect(count).toBe(6);
        for (let i = 0; i < count; i++) {
          const button = buttons.nth(i);
          // A closed card takes no room.
          const closed = await cardBox(page, i);
          expect(closed, `card ${i} closed`).toMatchObject({
            display: "none",
            width: 0,
            height: 0,
          });

          await button.scrollIntoViewIfNeeded();
          if (touch) await button.tap();
          else await button.click();
          await expect(button.locator("xpath=..")).toHaveAttribute("data-open", "");
          const box = await cardBox(page, i);
          expect(box?.display, `card ${i} shown`).not.toBe("none");
          expect(box?.width, `card ${i} has a box`).toBeGreaterThan(0);
          // Whole: no part outside the strip, which is itself cut by the page's width.
          const whole = box && {
            left: box.left - box.viewLeft >= -1,
            right: box.viewRight - box.right >= -1,
            top: box.top - box.viewTop >= -1,
            bottom: box.viewBottom - box.bottom >= -1,
          };
          expect(whole, `card ${i} whole at ${width}: ${JSON.stringify(box)}`).toEqual({
            left: true,
            right: true,
            top: true,
            bottom: true,
          });

          await page.keyboard.press("Escape");
          await expect(button.locator("xpath=..")).not.toHaveAttribute("data-open", "");
          await expect(button).toBeFocused();
          expect((await cardBox(page, i))?.display, `card ${i} after Escape`).toBe("none");
          // Move the pointer away so a hover does not keep the next one shown.
          await page.mouse.move(0, 0);
        }
      } finally {
        await close();
      }
    });

    test("Tab moves to the next event and closes the card it leaves", async ({ browser }) => {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, await gamePath("football", 8254));
        const buttons = page.getByRole("button", { name: BUTTONS });
        const first = buttons.first();
        await first.scrollIntoViewIfNeeded();
        if (touch) await first.tap();
        else await first.click();
        await expect(first.locator("xpath=..")).toHaveAttribute("data-open", "");
        await page.keyboard.press("Tab");
        await expect(first.locator("xpath=..")).not.toHaveAttribute("data-open", "");
        await expect(buttons.nth(1)).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(buttons.nth(1).locator("xpath=..")).toHaveAttribute("data-open", "");
        await page.keyboard.press("Enter");
        await expect(buttons.nth(1).locator("xpath=..")).not.toHaveAttribute("data-open", "");
      } finally {
        await close();
      }
    });
  });
}

test("a press elsewhere closes an open card", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 900);
  try {
    await open(page, await gamePath("football", 8254));
    const button = page.getByRole("button", { name: BUTTONS }).first();
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await expect(button.locator("xpath=..")).toHaveAttribute("data-open", "");
    await page.mouse.click(5, 5);
    await expect(button.locator("xpath=..")).not.toHaveAttribute("data-open", "");
  } finally {
    await close();
  }
});
