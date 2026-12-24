# Roadmap notes

Per task of `roadmap.md`: measured numbers, the owner's answers, dependencies; what its row says is not repeated. Whole-wiki sizes and times: `data-pipeline.md`.

## T32 The whole wiki

The owner answers four questions at the start, each with our suggestion:

1. **Volleyball's four competitions** with no row on the wiki (`ליגה א`, `ליגה ב`, `ליגה ארצית`, `מגן ההתאחדות`: 7 title entries, 1 game; the wiki is not edited, D100). Suggestion: not official, so out of `SHELF_ORDER` too; as official leagues, second-tier wins would show as "אליפות", with two false doubles. First settle whether `ליגה ארצית` is the lookup's `הליגה הארצית`.
2. **Football's `ליגת החירום`**, three games of 1948 (72518 to 72520): official or not is his decision.
3. **Two shares of known numbers.** 80% to name a season's top scorer (T30) or leader (T42): under it are 13 old football seasons and at least six volleyball ones. Half to show a player's own total, as now (`MIN_SHARE_RECORDED`, D115): 80% there would hide some of Sharp's career totals, recorded in 78-90% of his games.
4. **Old football players** show 0 where the wiki may only lack the number (12871, 1929 to 1933). Suggestion: goals "–" for a season with too few known scorers, `*` on a total with such gaps; assists and cards "–" before a first season he picks.

- **The nine committed seasons:** save every season's and game's API answer before and compare after (as T29 did); explain every difference. The committed `ids.json` keeps every ID.
- **Data:** a warning for shirt numbers above 99 (T29 drops them); 10 old volleyball seasons have hand-written squad lists (`סגל=`). A cup played twice in a season shows its year (`edition`); `title-shelf.tsx` keys cards by competition name, so 1966/68's two `גביע המדינה` need another key.
- **Export:** fresh, with T35's `title_games` files; T40 later adds its own files and only those are fetched. Hand the owner the title-gaps list (74 won titles with no marked game, 3 marked with no won title); it does not block.
- **Before T11** a club with several names is several rows in a player's "לפי יריבה"; no address has a club or competition ID, so an ID T11 retires was never public.
- **Tests (D111):** only `test_real_data.py` and `test_static_up_to_date.py` read the committed data; the full rebuild test runs in CI only. Measure both again (34 s and about 60 s, before T29). Not invariants (true on the slice only): seasons in date order (9 overlaps), an awarded game has no boxscore (8 do), coaches' games equal the record (95 seasons differ), players' points within the record.
- **Checks:** the smoke script's paths; CI's `mp-data check` and the up-to-date test keep working (D86). GitHub reads only the first 3,000 changed files of a push: run a skipped workflow by hand (D123).

## T17 Browser tests

- Decides the fate of `scripts/page-check.mjs` and `browser.mjs` (D118): replaced, or kept for quick looks. It runs on the test sample, so T32 does not move it; each later page task adds its own tests (T40 lists its checks here if it runs first). `smoke`'s identity check (D85) moves to Playwright's setup; the plan decides whether the Windows leg runs browsers (D86, D123).
- **Test data (D111):** the sample can be served (`build_sample(folder)`, `backend/tests/sample.py`, then `mp-api serve --data-dir <folder>/data`). `smoke.mjs` pins the nine seasons until T32 (two of its 404s then exist: football 1975/76, basketball 1993/94).
- **Page weight budget** joins here (T18: 25 KB gzip for the heaviest player page, Sharp's; a season page 21 KB).
- **Test setup, left by T47:** remove the stale `next@16.5.2` exception from `frontend/pnpm-workspace.yaml` (16.5.3 is pinned); turn on `unstubGlobals`, `unstubEnvs` and `restoreMocks` in the Vitest config, replacing the `conventions.md` line about putting back a replaced global; have the 8 lines of `isolate: false` (`vitest.config.ts`, `vitest.setup.ts`) reviewed: no reviewer saw them.

**Checks done by hand so far, one list.** Each is unguarded until this task.

- **Widths:** no sideways scroll at 320, 768, 1024 and at a 20px root font; no name split mid-word (320 to 1440); nothing under the header disc at 1200, 1280, 1440; phone previous / next cards at least 44px tall; cards and kind tabs, and no text past a card's edge, at 320 to 1280 (a card with no score; the three staff-card forms); the boxscore at 1280, 1440, 768, 390, 320 (label and stem rectangles, both teams with scripts off); the trophy never alone on a line at 320; the hero's long name (07-10-2022) clear of its pill.
- **Pages:** the three sports' definition-of-done games; the canvas players Zahavi 12974, Sharp 12037, Sokolov 969 at 390 and 1280 (by wiki page, never by ID); a goalkeeper, a player with no profile, none with titles, one game, the 1930s; the empty season 1937/38; the 14 title badges, none in football 2021/22 and volleyball 1976/77. T32 adds a game with unknown home / away and a repeated cup (1966/68).
- **The 503 page** on a production build: API stopped, hung, on another contract, scripts off, a click while it is down (D108).
- **Folding and contents (T38, T39):** fold by mouse, touch, Enter and Space; a bar closed by keyboard from far away stays in view; every contents entry with both sections closed and with one; click and hold of the mark; a games link in a new tab; Escape; a jump to a short last part and no blank screen after a closed one; one line at 1536 with a real scrollbar.
- **Back / forward:** from a ליגה and a גביע game with the same tab and card position, from an address without `#`; from a season row of the player table (same view, open seasons, scroll place); next season, new visit and reload start open.
- **Header (D120, D122):** slim by scroll and back up; a contents jump with a real mouse press of about 100 ms while the whole header shows; Tab and Shift+Tab through the open phone menu; an open laptop menu holds the page; every timeline event card by press, Escape and Tab, whole at 390 and 900; the search row on focus once search works.
- **Everywhere:** keyboard, no JavaScript (all three player views, every row), axe open and closed, print, no red; Ctrl+C on the dev loop (Ctrl+Break on Windows).
- **Behaviours the deleted source-text tests (T47, D123) named, to prove in a browser:**
  - Header: its own links and buttons do not scroll the page on focus (not the menu boxes); prints whole, not slim; the open panel's height counts the yellow line; the disc rule follows the header's width, the game hero's rows the content width only.
  - Data table: the scroll hint hides from 48rem and once the table fits; a tall table keeps head, total row and first column in view, no hairline gaps; prints every row.
  - Contents list: the progress line is the header's yellow line; the last part fills a screen so a jump puts its heading on top, not printed; from 96rem the marked name's pill never widens the list.
  - Section card: a closed section's content is hidden though its wrapper is flex; the fold sign is hidden with scripts off and in print; the bar is a 44px target.
  - Tabs: scripts off hides the tab list and shows every panel; from 48rem only the wide layouts' lists hide; bar tabs stack icon over word on a phone, side by side from 48rem.
  - Corner badge scales with its box; basketball's name column sticks where the number column ends; a closed timeline event card takes no room.
- **Not yet checked:** the boxscore's "not yet proved" parts (`pages.md`); the owner's try of the player table's inside scroll on a real phone (T29); a real screen reader; non-Chrome browsers; a jump to גביע on real phones (iOS Safari, Android).

## T45 Info bar

The owner's request, 2026-12-24: he decides, so nothing is built before every bar is agreed. Per bar: today's facts, what else the data gives and for which years, then he picks. An unknown fact drops out of the bar. Shown today:

- **Season** (official games; `lib/season/hero.ts`): football ניצחונות (%), תיקו, הפסדים, שערים, רשתות נקיות; basketball ניצחונות (%), הפסדים, נקודות למשחק, הפרש למשחק; volleyball ניצחונות (%), הפסדים, מערכות, יחס מערכות.
- **Game** (`lib/game/hero.ts`), the same in all three: תאריך, שעה, מגרש, קהל, סוג משחק.
- **Player** (`lib/player/model.ts`): football שערים, שערים למשחק, בישולים, ניצחונות, תארים (a goalkeeper: רשתות נקיות, בהרכב, בישולים, ניצחונות, תארים); basketball נקודות, נקודות למשחק, אסיסטים, ניצחונות, תארים; volleyball נקודות, נקודות למשחק, שיא במשחק, ניצחונות, תארים.

## T46 Legends

The owner's request, 2026-12-24. What each legend shows, and when, moves behind the "?":

- **Football timeline:** the lead colours (no lead legend on a gray bar); "בישול" only when used; red only when the game has a red card; the footnote "* דקה לא ידועה".
- **Lineups:** glove = goalkeeper, yellow "C" = captain, substitutes tinted. **Basketball:** the chips יתרון / פיגור / שוויון and the bench tint. **Volleyball:** the sets Maccabi won are tinted.
- **Season squad and player page** (`ui/legend`): the icons shown and the trophy.

It opens by a press, a tap or the keyboard, as the timeline's event cards do, and stays inside the window. The owner decides whether the quarters' and sets' team colours stay in view: the bars mean nothing without them on a phone.

## T44 Players list

- Each row shows his seasons, games and goals / points; the page turns on the menu's "שחקנים" and the player page's breadcrumb; no export.
- Measured on the whole wiki: 803 football, 416 basketball and 268 volleyball players; the whole football list is 162 KB of JSON, so a page shows about 50. Counting every player takes about 4 s for the three sports: once at the API's start, never per request.
- **Search** is a plain form with the filters in the address (`?q=…&position=…&decade=…&sort=…&page=2`): no JavaScript needed, shareable, survives Back; searching while typing is an extra. The API filters, by `match_key` and by foreign name too (742 players have one). T13 reuses it.
- **For the mockups:** "ללא עמדה" is 107 football, 60 basketball, 76 volleyball players; goalkeepers have clean sheets and need a place when sorted by goals; volleyball points are often partial (`*`); old football goals follow T32's answer; a decade means he played in it; the default order must not open with the 162 players of one game.

## T18 Caching

- Measured on the whole wiki: the menu's three lists are 232 seasons, 44 KB on every page view, more than a season page's own answer.
- The gate (`proxy.ts`, D108) asks `/api/health` before every page view and prefetch: a cached page must be served while the API is down, with health's `data_version` as the key (`/api/health` itself is never cached, D85). A hung season call takes up to 10 s today; the cache removes it. The 404 page shares the 503 page's card (`ui/unavailable.tsx`). If `cacheComponents` is turned on, recheck `useVisitState` (D110; `frontend.md`). Hosting: D20, D68; "היום לפני…" needs its own rule (T33).

## T33 Home page

Shows Maccabi's games on this date in all three sports; every item links to a page that exists; `/` is only a heading today. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day". That changes at midnight Israel time even when the data has not, so T18's "until the data changes" cannot be the only cache rule. The endpoint takes the day from the caller (`israelToday()`, D116). Days with few games need a designed state (24 have under 5, none zero). One mockup includes a way to every season; if picked, T09 is absorbed.

## T40 Media icons

Agreed 2026-12-23; the rights question stays out (T34); the card stays one link. Version 1 only says what exists, with no links (the owner confirms at the start that this is enough); each icon has a Hebrew name for screen readers.

- First measure what exists in basketball and volleyball and where video is recorded; the task lists each sport's icons. A type that cannot be matched to its game reliably waits.
- **Matching:** football tickets name no game, so match by the exact date in the file name (2 dates on the whole wiki have two games); an unreadable date, or one that fits no game or two, gives no icon and a build warning. Programme icons follow the real files, not the wiki's broken lookup.
- The export is sized for the whole wiki (after T32 it fetches only its own files) and gives `Job` in `cargo/snapshot.py` an explicit kind. Test rows go in the sample through `add_raw_file`, never in the fixture on disk (D111).

## T11 Identity

- Groups names as the wiki does (`CanonicalName`, `CurrentName`). Covers clubs, competitions and venues; people are T28's. Venues that differ only by `אצטדיון` (6 pairs) join; on the whole wiki 24 clubs have two or more names (10 football, 1 basketball, 13 volleyball). Test renames go in the sample (`add_raw_file`, D111).
- The registry is written only through `output.write_registry` and `output.publish_registry` (D109). Retired IDs stay recorded: `IdRegistry` takes the highest ID in use plus one, so merging away the highest would hand it out again (D57).
- It rewrites the ID step, so it also splits `build()` and moves the competition and venue parts of `test_season_rules.py` to their own file.

## T42 Season leaders

- Lists: football appearances, goals, assists, cards; basketball points, rebounds, assists; volleyball points; names link to the player pages; it adds to the API, no new export. The per-player tallies exist (`domain/appearances.py`, `Totals`); the wiki splits these lists by ליגה / גביע / בינלאומי.
- **Game pages count a basketball stat as known from one stray value** (rebounds in 1980/81: 28 games with one player each). Use the rule of `appearances.py` there too: recorded when 2 or more Maccabi lines have a non-zero value (D115).
- **"Known" is one server rule:** the wiki stores an unrecorded basketball number as 0 (D96), so a list needs a minimum share of games with numbers (T32's answer). At 80%: basketball points 54 of 75 seasons, rebounds and assists 34; volleyball points 12 of 52, and not 2022/23 (71%).
- Football assists and cards cannot be proved complete: a note or a first season; assists are thin before the 1950s, Maccabi has no yellow cards before the 1970s. The mockups show what the lists add to the squad cards, else only the first five, and settle yellow and red cards together or apart.
- Partial lineups carry "לפי ההרכבים הידועים". Its own contents entry (a third part in `seasonToc`, one more line in a 600px-high window); it folds like T39's sections.

## Parked

- **T19 / T13, the shared card:** T19 needs T32 (a head-to-head over 9 seasons would mislead). The first of them moves the match card and its model (`season/game-card`) to `components/ui/` and `lib/`, with `nameParts` out of `lib/game/hero.ts` (D90); grouping and kind tabs stay in `season/`; the title badge (T35) and media icons (T40) go with the card. At the third user, `GAME_TITLE_LABEL` and `TITLE_LABEL` get one label helper. T13: filters in the URL, replacing the wiki's game-search form and categories; a cursor-paged endpoint; home / away has בית / חוץ / נייטרלי / רדיוס; technical results are a filter too.
- **T41** (health review, 2026-12-23): `openapi.json` must not change; the contract tests on the sample pass unchanged (D111). Also keyword arguments in `api/assemble.py`, enum-name tables derived from the enums, `SideName` and `PeriodKind` defined once, the season label to file name once (five copies).
- **T27:** comes after T17 (its screenshots prove nothing moved) and adds the `px-ok` marker. Counted at the T43 review: 281 px literals in component styles, 5 bare `z-index`, 4 screen-reader-only styles; the yellow trophy disc is drawn in four places. Keep the five `box-sizing: content-box` elements. The fold's colours fit only the blue bar, so a folding white card needs its own. `basketball-stats` and `lineups-section` hold a copy of `ui/legend.tsx`, `period-strip` and `football-timeline` near copies. Also: a `cx()` helper, the two `contrast.test.ts` asserts left from T23, no block drawn twice (previous / next, hero art, squad words).
- **T34:** as T30's canvas: the coach's photo replaces the silhouette, the team photo sits beside the staff card (under it on phones); with no photo the page stays as today; later photos follow the same answer. On the whole wiki 66 of 103 coaches (8.8 MB) and 123 of 231 seasons (138 MB) have a photo, as originals, no licence or credit in the files checked. Setting up R2 in the task makes it L.
- **T28:** the page name in `profiles.json` becomes the display name. 2 names appear in two sports on the whole wiki (`אורי כהן`, `נוימן`). A retired ID's `/players/<id>` answers 301 to the kept one; a merged person needs one page with a section per sport (a page is per ID today, `features.md`).
- **Postgres:** `schema/` first follows D95's departures. **T09** turns the grey "כל העונות" into a link; records are official only; with the full data the menu links 4 of each sport's 53 to 103 seasons.
- **Coach page:** the staff card's names link to it; no export. **Sports filter:** designed in the same task.
- **T14:** today's season slug already fits all 231 season labels (T12); titles such as `משחק:…`, `עונת 1976/77`, `עונת 1937`, `עונת 1966/68`, normalised once (D45).
- **T20:** merges the icon files and the fold's plus / minus (T39); first use: the game page's facts strip, icons in place of "תאריך", "שעה", "מגרש", "קהל", "סוג משחק", each label kept as the accessible name.

## Left from the 2026-12 code review (deleted; in git history)

No task: rename `/seasons/{season}/games` to `/seasons/{season}` (it returns the whole season page) before a second client uses it; `X-Powered-By` and security headers; `data/` grows with every re-export (176 MB on disk, 8 MB packed for the whole wiki, T12).
