# Songs portal: `/songs` (T50)

The reader sees a banner of three stands photos, a filter box on its bottom edge, then song shelves; once anything is filtered, a results list in place of the shelves. The `<h1>` is for screen readers. Design A (owner, 2026-12-25); **the filter box is a first version the owner may change** (D135).

- **Banner:** each slide's title, text and button (a filtered list) are all in `lib/songs/banner.ts`, numbers counted from the data. Moves every 6 s; waits under mouse or focus, stops once a control is used or with reduced motion. Slides share one grid cell, so the height never jumps. One photo shows its photographer's credit in small text, because the crop hides it.
- **Filters live in the address** (`q`, `kind`, `sport`, `season`, `org`, `show`): shareable, Back works. A bad value is the empty result, not a 404. Search ignores quotes and niqqud, covers names, tune and performer, not the words. Chips take one value each, counts follow the other filters.
- **Shelves** (nothing filtered): the newest season with at least 5 songs, the four kinds, premiere songs; newest first, pictures first; 10 each, with arrows, or a swipe on phones (owner). **Results:** 20, then 40 more; unknown season last.
- **Card:** the first video's still, else the treble clef; badges for season, sport, organisation, an unknown one left out (owner, 2026-12-25).
- **Without scripts:** a search button, chips as links, the first photo; shelves, results and links work.
- **Waiting and failing (T61):** the route is in a group, `app/songs/(portal)/`, so its `error.tsx` does not catch song pages. A filter that goes through the server turns the cards into grey ones under a white box (logo, "מסננים את השירים…"); the box stays usable, "עוד שירים" shows none. In the owner's design the heading ("422 שירים") stayed above the grey cards; the build covers it with them. A failed list: "השירים לא נטענו", "הסינון שבחרתם נשמר. אפשר לנסות שוב.", "נסו שוב".
