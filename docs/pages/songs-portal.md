# Songs portal: `/songs` (T50)

The reader sees a banner of three stands photos, a filter box on its bottom edge, then song shelves; once anything is filtered, a results list in place of the shelves. Design A (owner, 2026-12-25). The tickets portal is built on the same blocks (below; `tickets-portal.md`).

- **Banner:** each slide's title, text and button (a filtered list) are all in `lib/songs/banner.ts`, numbers counted from the data. One photo shows its photographer's credit in small text, because the crop hides it.
- **Filters:** `q`, `kind`, `sport`, `season`, `org`, `show`. Search ignores quotes and niqqud, covers names, tune and performer, not the words.
- **Shelves:** the newest season with at least 5 songs, the four kinds, premiere songs; newest first, pictures first. In the results an unknown season is last.
- **Tile** (T54): always the poster (no numbers): the first video's still, else the treble clef. The one badge is the organisation, none for the branch (owner, 2027-01-01). Beside the name and under it (D221): the kind and the season; with a premiere game "בכורה מול X" and its score. A filtered list does not repeat its season or organisation (owner, 2026-12-28).
- The route is in a group, `app/songs/(portal)/`, so its `error.tsx` does not catch song pages.

## What the songs and tickets portals share

Code: `components/ui/browse/`, `lib/browse.ts`. A portal keeps its filters, rules, words and a thin client box. **The box is not the filter panel** of the other portals (D135); it takes the shared search field and lists (`opponents.md`, T145): a long choice opens as a list, a sheet on a phone. The `<h1>` is for screen readers.

- **Banner** (`components/ui/banner`, also the titles portal): moves every 6 s; waits under mouse or focus, stops once a control is used or with reduced motion. Slides share one grid cell, so the height never jumps. On a tablet the shade reaches further over the photo, so the words stay readable (`frontend.md`).
- **Filters live in the address:** shareable, Back works. An unknown value is ignored (also one the box does not list), a repeated one read as its first. Chips take one value each, counts follow the other filters; one at 0 cannot be pressed unless it is the chosen one.
- **Shelves** (nothing filtered): 10 each, with arrows, or a swipe on phones (owner). The contents list (`shell.md`) names them. **Results:** 20, then 40 more, and no contents list.
  - **Trap:** `PageToc` with no parts draws no nav but keeps its children's place, so the filter box is not mounted anew.
- **Without scripts:** a search button, chips and lists as links, the first photo; shelves, results and links work.
- **Waiting and failing (T61):** a filter that goes through the server turns the cards into grey ones under a white box (logo, "מסננים את …"); the box stays usable, "עוד" shows none. In the owner's design the heading stayed above the grey cards; the build covers it with them. A failed list says so, that the chosen filter is kept, and "נסו שוב".
