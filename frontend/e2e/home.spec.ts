import { expect, type Locator, type Page, test } from "@playwright/test";
import { toc } from "./contents";
import { paths, SAMPLE, songPath } from "./sample";
import { DESKTOP, open, PHONE } from "./sound";

// The progress board (T158), in the home page's place.

const row = (page: Page, kind: string) => page.locator(`main li[data-kind="${kind}"]`);

test("a ball opens a random page of its kind and branch, and Back returns to the board @smoke", async ({
  page,
}) => {
  test.slow(); // a page of each kind and back to the board
  for (const [kind, branch, address] of [
    ["game", "כדורגל", /\/football\/games\/\d+$/],
    ["season", "כדורסל", /\/basketball\/seasons\/[\d-]+$/],
    ["opponent", "כדורעף", /\/volleyball\/opponents\/\d+$/],
    ["player", "כדורגל", /\/players\/\d+$/],
    ["venue", "כדורגל", /\/football\/venues\/\d+$/],
    ["competition", "כדורסל", /\/basketball\/competitions\/\d+$/],
    ["song", "כדורסל", /\/songs\/\d+$/],
    ["cabinet", "כדורסל", /\/basketball\/titles$/],
  ] as const) {
    await open(page, "/");
    await row(page, kind).getByRole("link", { name: branch }).click();
    await expect(page).toHaveURL(address);
    await expect(page.locator("main h1").first()).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1, name: "לוח התקדמות" })).toBeVisible();
  }
});

test("each press may give another page, and an address of no kind is a 404", async ({
  request,
}) => {
  const asked = await Promise.all(
    Array.from({ length: 12 }, () => request.get("/random/game/football", { maxRedirects: 0 })),
  );
  for (const answer of asked) {
    expect(answer.status()).toBe(307);
    expect(answer.headers()["cache-control"]).toBe("no-store");
  }
  expect(new Set(asked.map((answer) => answer.headers().location)).size).toBeGreaterThan(1);
  expect((await request.get("/random/coach/football")).status()).toBe(404);
});

test("columns on a desktop, chips on a phone, and a reader of the page hears both the same", async ({
  page,
}) => {
  const marks = row(page, "game").getByRole("list");
  const branch = row(page, "game").getByText("כדורגל");
  for (const [size, words] of [
    [PHONE, false],
    [DESKTOP, true],
  ] as const) {
    await page.setViewportSize(size);
    await open(page, "/");
    await expect(marks).toMatchAriaSnapshot(`
      - list:
        - listitem: אין תוכן עניינים
        - listitem: הערות
        - listitem: קודם והבא
    `);
    await expect(branch).toBeVisible({ visible: words });
    await expect(page.getByText("קודם והבא").first()).toBeVisible({ visible: words });
  }
});

// The marks are written by hand, the contents list's apart: here they meet the pages themselves.
const EXAMPLE: Record<string, () => Promise<string>> = {
  season: async () => SAMPLE.double,
  game: SAMPLE.fullGame,
  player: SAMPLE.striker,
  opponent: SAMPLE.twoNameClub,
  venue: SAMPLE.busyVenue,
  song: () => songPath(SAMPLE.fullSongId),
  coach: SAMPLE.coach,
  cabinet: async () => paths.cabinet("basketball"),
  // The sample's league: enough titles for a contents list.
  competition: SAMPLE.busyCompetition,
  sportsSeasons: async () => paths.sportsSeasons(),
  players: async () => paths.players({ tab: "all" }),
  opponents: async () => paths.opponents(),
  venues: async () => paths.venues(),
  competitions: async () => paths.competitions(),
  songs: async () => paths.songs(),
  tickets: async () => paths.tickets(),
  posters: async () => paths.posters(),
  library: async () => paths.library(),
  libraryItem: SAMPLE.libraryItem,
  gamesSearch: async () => paths.gamesSearch(),
  titles: async () => paths.titles(),
};

test("the board has a row for each example, no other", async ({ page }) => {
  await open(page, "/");
  const kinds = await page
    .locator("main li[data-kind]")
    .evaluateAll((rows) => rows.map((one) => one.getAttribute("data-kind")));
  expect(kinds.sort()).toEqual(Object.keys(EXAMPLE).sort());
});

/** The sample has too few tickets and posters for the three shelves a contents list needs. */
const NOT_IN_SAMPLE: Record<string, string> = {
  tickets: "תוכן עניינים",
  posters: "תוכן עניינים",
};

for (const [kind, example] of Object.entries(EXAMPLE)) {
  test(`what the board says of ${kind} is what its page has`, async ({ page }) => {
    await open(page, "/");
    const marks = await row(page, kind).getByRole("listitem").allTextContents();
    expect(marks.length).toBeGreaterThan(0);
    await open(page, await example());
    const main = page.locator("main");
    const found: Record<string, Locator> = {
      "תוכן עניינים": toc(page),
      הערות: main.getByRole("heading", { level: 2, name: "הערות" }),
      "קודם והבא": main.getByRole("navigation", { name: /סמוכ/ }),
      סינון: main
        .getByRole("search", { name: "חיפוש וסינון" })
        .or(main.getByRole("navigation", { name: "סינון לפי תואר" }))
        .or(main.getByRole("region", { name: "החיפוש", exact: true })),
    };
    for (const mark of marks) {
      const feature = mark.replace(/^אין/, "").trim();
      if (NOT_IN_SAMPLE[kind] === feature) continue;
      const there = await found[feature]?.count();
      expect(there === undefined ? null : there > 0, feature).toBe(!mark.startsWith("אין"));
    }
  });
}
