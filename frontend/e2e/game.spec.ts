import { expect, test } from "@playwright/test";
import { gamePath, SAMPLE } from "./sample";
import { onScreen, open, sideways } from "./sound";

// The football timeline of game 8254: six goals. Each event is a button; its card is drawn
// only while open (press) or hovered, and is moved so that it is whole inside the strip.
// A goal's button is named by what it shows, then the sentence; so an event's button is found by its card.
const BUTTONS = "xpath=//button[following-sibling::*[@data-event-card]]";

/** Where an event's card is, as boxes; `null` when it has no box (closed). */
async function cardBox(page: import("@playwright/test").Page, index: number) {
  return page.evaluate((i) => {
    const button = [...document.querySelectorAll("button")].filter(
      (b) => b.parentElement?.querySelector(":scope > [data-event-card]") != null,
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
        await open(page, await SAMPLE.fullGame());
        const buttons = page.locator(BUTTONS);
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
  });
}

// The keyboard moves between events the same at every width: once.
test("Tab moves to the next event and closes the card it leaves", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 900);
  try {
    await open(page, await SAMPLE.fullGame());
    const buttons = page.locator(BUTTONS);
    const first = buttons.first();
    await first.scrollIntoViewIfNeeded();
    await first.click();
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

test("a press elsewhere closes an open card", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 900);
  try {
    await open(page, await SAMPLE.fullGame());
    const button = page.locator(BUTTONS).first();
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await expect(button.locator("xpath=..")).toHaveAttribute("data-open", "");
    await page.mouse.click(5, 5);
    await expect(button.locator("xpath=..")).not.toHaveAttribute("data-open", "");
  } finally {
    await close();
  }
});

// The sample's friendly 23837 crowds the timeline: two opponent goals, an opponent substitution at
// 30 (a two-row card with little room above it) and a Maccabi yellow card at the bar's start.
for (const width of [390, 900]) {
  test(`the crowded timeline's cards keep to the strip at ${width}`, async ({ browser }) => {
    const { page, close } = await onScreen(browser, width);
    try {
      await open(page, await gamePath("football", 23837));
      const opened = async (name: RegExp) => {
        const button = page.getByRole("button", { name });
        await button.scrollIntoViewIfNeeded();
        await button.dispatchEvent("click");
        await expect(button.locator("xpath=..")).toHaveAttribute("data-open", "");
        return button.evaluate((element) => {
          const spot = element.parentElement as HTMLElement;
          const card = spot.querySelector<HTMLElement>("[data-event-card]") as HTMLElement;
          const section = element.closest("section") as HTMLElement;
          const strip = section.getBoundingClientRect();
          const box = card.getBoundingClientRect();
          const event = element.getBoundingClientRect();
          return {
            below: box.top >= event.bottom - 1,
            shift: card.style.getPropertyValue("--shift-x"),
            whole:
              box.left >= Math.max(strip.left, 0) - 1 &&
              box.right <= Math.min(strip.right, document.documentElement.clientWidth) + 1 &&
              box.top >= strip.top - 1 &&
              // Its own horizontal scrollbar is not room for a card (as `cardBox` above).
              box.bottom <= strip.top + section.clientHeight + 1,
          };
        });
      };
      const swap = await opened(/^דקה 30, /);
      expect(swap.below, "the opponent's substitution opens below its mark").toBe(true);
      expect(swap.whole, "the substitution's card is whole").toBe(true);
      await page.keyboard.press("Escape");
      const yellow = await opened(/^דקה 2, /);
      expect(yellow.shift, "the card at minute 2 is moved sideways").not.toBe("0px");
      expect(yellow.whole, "the yellow card's card is whole").toBe(true);
    } finally {
      await close();
    }
  });
}

// A game with no lineup still tells its known coach (T64): 8261 is football with a coach and no
// lineup, 53942 basketball with quarters and a coach and no lineup.
for (const width of [390, 900]) {
  test(`a game with no lineup shows its coaches card at ${width}`, async ({ browser }) => {
    const { page, close } = await onScreen(browser, width);
    try {
      for (const [sport, wikiPage] of [
        ["football", 8261],
        ["basketball", 53942],
      ] as const) {
        await open(page, await gamePath(sport, wikiPage));
        await expect(page.getByRole("heading", { name: /^(מאמן|מאמנים)$/ })).toBeVisible();
        if (sport === "basketball") {
          await expect(page.getByRole("heading", { name: "מהלך המשחק" })).toBeVisible();
        } else {
          await expect(page.getByText("אין עדיין נתוני הרכב")).toBeVisible();
        }
        expect(await sideways(page), `${sport} ${wikiPage}: no sideways scroll`).toBe(0);
      }
    } finally {
      await close();
    }
  });
}

// The game page's section titles are the blue bars of the other pages, 40px high; the timeline, the
// period strip, the coaches and the keepsakes stand in a card 12px under their bar, the others do not.
const CARD_TITLES = /^(מהלך המשחק|מאמן|מאמנים|הערות|כרטיס המשחק|כרזת המשחק|מזכרות מהמשחק)$/;

for (const width of [390, 1280]) {
  test(`a game's section titles are 40px bars with the card under them at ${width}`, async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, width);
    try {
      for (const [sport, wikiPage] of [
        ["football", 8254],
        ["basketball", 53942],
        ["volleyball", 36517],
      ] as const) {
        await open(page, await gamePath(sport, wikiPage));
        const sections = await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              "main section:has(> h2:first-child), main section:has(> div:first-child > h2:first-child)",
            ),
          ].map((section) => {
            const bar = section.firstElementChild as HTMLElement;
            // Inside the box that folds.
            const last = (section.lastElementChild?.firstElementChild ?? bar) as HTMLElement;
            const style = getComputedStyle(last);
            const card =
              last !== bar &&
              style.borderTopWidth === "1px" &&
              style.backgroundColor !== "rgba(0, 0, 0, 0)"
                ? last
                : null;
            return {
              title: section.querySelector("h2")?.textContent?.trim() ?? "",
              height: Math.round(bar.getBoundingClientRect().height),
              gap: card
                ? Math.round(card.getBoundingClientRect().top - bar.getBoundingClientRect().bottom)
                : null,
            };
          }),
        );
        expect(sections.length, `${sport}: sections`).toBeGreaterThan(0);
        for (const { title, height, gap } of sections) {
          expect(height, `${sport} ${title}: bar height`).toBe(40);
          if (CARD_TITLES.test(title))
            expect(gap, `${sport} ${title}: card under its bar`).toBe(12);
          else expect(gap, `${sport} ${title}: no card`).toBeNull();
        }
      }
    } finally {
      await close();
    }
  });
}

// A period's number stands on the row of its bar: a stacked card would put them on rows of their own.
test("a period's number is on the row of its bar at 1280", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 1280);
  try {
    for (const [sport, wikiPage] of [
      ["basketball", 53942],
      ["volleyball", 36517],
    ] as const) {
      await open(page, await gamePath(sport, wikiPage));
      const rows = await page.evaluate(() => {
        const centre = (el: Element | null) => {
          const box = el?.getBoundingClientRect();
          return box ? box.top + box.height / 2 : null;
        };
        return [...document.querySelectorAll("li:has([class*='track'])")].map((card) => {
          const track = card.querySelector("[class*='track']");
          const other = card.querySelector("[class*='bar-value']");
          return [centre(track), centre(other)];
        });
      });
      expect(rows.length, `${sport}: period cards`).toBeGreaterThan(0);
      for (const [track, other] of rows) {
        expect(track, `${sport}: bar drawn`).not.toBeNull();
        expect(other, `${sport}: number drawn`).not.toBeNull();
        expect(Math.abs((track as number) - (other as number)), `${sport}: same row`).toBeLessThan(
          4,
        );
      }
    }
  } finally {
    await close();
  }
});

test("the game's ticket opens in the viewer, with no arrows, count or game button", async ({
  page,
}) => {
  await open(page, await gamePath("football", 8256));
  const ticket = page.getByRole("link", { name: "כרטיס המשחק: לתמונה הגדולה" });
  await ticket.click();
  const viewer = page.locator("dialog[open]");
  await expect(viewer.getByRole("heading", { name: "כרטיס המשחק" })).toBeVisible();
  // The close button and the picture's own: no arrows.
  await expect(viewer.getByRole("button")).toHaveCount(2);
  await expect(viewer.getByRole("link")).toHaveCount(0);
  await expect(viewer).not.toContainText("מתוך");
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(ticket).toBeFocused();
});
