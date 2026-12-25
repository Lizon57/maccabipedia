# Roadmap notes

Per task of `roadmap.md`: measured numbers, the owner's answers, dependencies; what its row says is not repeated. Whole-wiki sizes and times: `data-pipeline.md`.

## T32 The whole wiki

The owner answers four questions at the start, each with our suggestion:

1. **Volleyball's four competitions** with no row on the wiki (`ליגה א`, `ליגה ב`, `ליגה ארצית`, `מגן ההתאחדות`: 7 title entries, 1 game; the wiki is not edited, D100). Suggestion: not official, so out of `SHELF_ORDER` too; as official leagues, second-tier wins would show as "אליפות", with two false doubles. First settle whether `ליגה ארצית` is the lookup's `הליגה הארצית`.
2. **Football's `ליגת החירום`**, three games of 1948 (72518 to 72520): official or not is the owner's decision.
3. **Two shares of known numbers.** 80% to name a season's top scorer (T30) or leader (T42): under it are 13 old football seasons and at least six volleyball ones. Half to show a player's own total, as now (`MIN_SHARE_RECORDED`, D115): 80% there would hide some of Sharp's career totals, recorded in 78-90% of his games.
4. **Old football players** show 0 where the wiki may only lack the number (12871, 1929 to 1933). Suggestion: goals "–" for a season with too few known scorers, `*` on a total with such gaps; assists and cards "–" before a first season the owner picks.

- **The nine committed seasons:** save every season's and game's API answer before and compare after (as T29 did); explain every difference. The committed `ids.json` keeps every ID.
- **Data:** a warning for shirt numbers above 99 (T29 drops them); 10 old volleyball seasons have hand-written squad lists (`סגל=`). A cup played twice in a season shows its year (`edition`); `title-shelf.tsx` keys cards by competition name, so 1966/68's two `גביע המדינה` need another key.
- **Export:** fresh, with T35's `title_games` and T49's `songs` files (about 15 requests); `data/chords/` (none yet) is hand-written: carry it over, never overwrite it. T40 later adds its own files and only those are fetched. Hand the owner the title-gaps list (74 won titles with no marked game, 3 marked with no won title); it does not block.
- **Before T11** a club with several names is several rows in a player's "לפי יריבה"; no address has a club or competition ID, so an ID T11 retires was never public.
- **Tests (D111):** only `test_real_data.py` and `test_static_up_to_date.py` read the committed data; the full rebuild test runs in CI only. Measure both again (34 s and about 60 s, before T29). Not invariants (true on the slice only): seasons in date order (9 overlaps), an awarded game has no boxscore (8 do), coaches' games equal the record (95 seasons differ), players' points within the record.
- **Checks:** by hand with `page-check` on the committed data (the browser tests run on the sample and do not move): Zahavi 12974, Sharp 12037, Sokolov 969 at 390 and 1280 (by wiki page, never by ID); a goalkeeper, a player with no profile, one with no titles, one with one game; a few player songs and the 10 songs with a premiere game, whose links turn on by themselves (D128); the 14 title badges, none in football 2021/22 and volleyball 1976/77; 1937/38, the 1930s; new cases: a game with unknown home / away, 1966/68's repeated cup; and the page weight budget (T17): `--max-kb=25` on Sharp's player page, `--max-kb=21` on a season page; a CI guard would cost a second build. **Kept answers (T18):** measure the web server's memory with the whole wiki (estimate: 105 MB of answers; `CAP_BYTES` is 64 MB). CI's `mp-data check` and the up-to-date test keep working (D86). GitHub reads only the first 3,000 changed files of a push: run a skipped workflow by hand (D123).
- **Docs:** `data-pipeline.md` has 16 bytes left under its limit: cut its "The first slice" section, which this task ends.

## T50 Songs portal

- **Songs (T49):** 482: football 422, basketball 53, volleyball 7; שחקן 251, יציע 195, אולפן 20, אליפות 16. 268 have a video. 202 name an organisation, only four of them (מכבי פנאטיקס, השחקן ה-12, The Gate, Gate 11); 396 a premiere season, 3 of these a bare `2020`, so a season filter needs a "not known" answer for 86.
- **The API answer** carries names and facts, never words (D128); it comes from the rows the store already holds. A player's songs share his name, so the row shows the page name ("2" kept).
- **Search** is a plain form with the filters in the address (`?q=…&sport=…&kind=…`): no JavaScript needed, shareable, survives Back; searching while typing is an extra. The API filters by `match_key`. T44 and T13 reuse it. A bad filter value shows an empty result, never `notFound()`.
- **API down (T18):** an answer with a query is not kept, so a filtered list is then the 503 page, unless the web server loads all 482 once and filters itself. Decide in the plan.
- **The gate:** `/songs` needs no rule in `page-exists.ts` (no ID or sport in the address to check) and nothing in `/api/pages`.
- **The song row** goes in `components/ui/`, shared with T51.
- Links to turn on: `routes.ts`, `nav.ts` ("שירים"), the song page's breadcrumb and organisation line, which lead to the filtered list.
- The list endpoint can replace `songPath`'s reading of `ids.json` (`e2e/sample.ts`).
- `pages.md` is almost at its limit: cut as you write (T45 and T51 too).

## T45 Info bar

The owner's request, 2026-12-24: the owner decides, so nothing is built before every bar is agreed. Per bar: today's facts, what else the data gives and for which years, then the owner picks. An unknown fact drops out of the bar. The song page's bar stays as chosen in T49. Shown today:

- **Season** (official games; `lib/season/hero.ts`): football ניצחונות (%), תיקו, הפסדים, שערים, רשתות נקיות; basketball ניצחונות (%), הפסדים, נקודות למשחק, הפרש למשחק; volleyball ניצחונות (%), הפסדים, מערכות, יחס מערכות.
- **Game** (`lib/game/hero.ts`), the same in all three: תאריך, שעה, מגרש, קהל, סוג משחק.
- **Player** (`lib/player/model.ts`): football שערים, שערים למשחק, בישולים, ניצחונות, תארים (a goalkeeper: רשתות נקיות, בהרכב, בישולים, ניצחונות, תארים); basketball נקודות, נקודות למשחק, אסיסטים, ניצחונות, תארים; volleyball נקודות, נקודות למשחק, שיא במשחק, ניצחונות, תארים.

## T48 Browser-test fixes

From T17's run (health review, 2026-12-24). Each case it adds leaves `frontend.md`'s "Not guarded" list.

- **Timeline buttons:** the spoken name (`spoken`, `components/game/timeline-event.tsx`) starts with the button's visible text (axe `label-content-name-mismatch`, WCAG 2.5.3); then delete `TIMELINE_MISMATCH` and its skip in `e2e/pages.spec.ts`.
- **Print:** a player's closed seasons print their rows by competition, as `data-table.module.css:173` says (paper cannot open a season); a case in `print.spec.ts`.
- **Sample cases with no test today** (rows in `tests/sample.py`, D111): a hero text long enough to reach the header disc (the top row's minimum height, `--shell-overhang`); a timeline card that must open to the other side and one shifted sideways; a table that overflows at 390, with its hint; a basketball boxscore wide enough to scroll at 390, replacing the injected column.
- **A test only:** a player page's view (not only open seasons and place) kept after Back.
- **The gate's 404 check:** a test lists the `app/` routes with a `[param]` and fails when `lib/page-exists.ts` has no rule for one: an unknown address there would be Next's blank 404. Before T44.

## T51 Songs on the player and season pages

- **Shown today**, on the nine seasons: 40 of the 251 player songs, on 38 players' pages (at most 3 each); 12 season songs (football 2021/22 has 6 and 1976/77 one, basketball 2011/12 has 5). The rest appear by themselves after T32, up to 24 in a season (football 2007/08), so the list is compact.
- The API already matches songs to players and seasons at its start (`SongIndex`, `api/song.py`): a lookup by season, one field in each of the two answers, one shared list block of T50's song row. A name two people of one sport share gets no link, as on the song page.
- **Product manager, at the start:** does a season also show its title songs (the win season, `עונת זכיה`)? Where does the block sit on the season page, and does it get an entry in the contents list?

## T27 Design-system pass

- **Font sizes:** 22 are in px (the heroes, the menu, the header, one event icon), so a larger browser font leaves them small; they become rem tokens. **Check (product manager):** header, menu and heroes at a 200% browser font, at 390 and 1280: nothing cut off, no sideways scroll.
- **At the normal font size nothing moves**: `page-check` pictures before and after, and the browser tests' geometry.
- **Drawn more than once:** the yellow count box (`player-hero`, `season-hero`), the 56px hero title (season, player, song), the screen-reader-only style (`globals.css`, `staff-card`, `words`, `toc-lines`), the yellow trophy disc (`career-table`, `titles-card`, `ui/legend`, `game-card`), previous / next, hero art, squad words.
- **Px:** 399 lines in component styles (2026-12-25); the test that stops new ones has a `px-ok` marker. **`z-index`:** 12 bare numbers, their order told in comments (`site-nav.module.css:258`): extend the `--z-*` tokens, no second family.
- Keep the three `box-sizing: content-box` elements and check the tall table's hairline gaps. The fold's colours fit only the blue bar, so a folding white card needs its own. Also a `cx()` helper and the two `contrast.test.ts` asserts left from T23.
- **Ask the owner when it is picked:** drop `/styleguide`? D5 paired it with Playwright screenshots, which D125 left out; `stack.md` still promises it.

## T44 Players list

- Each row shows his seasons, games and goals / points; the page turns on the menu's "שחקנים" and the player page's breadcrumb; no export. An unknown sport is a 404 only with a sport check for `/<sport>/players` in `page-exists.ts` (T18); nothing in `/api/pages`.
- Measured on the whole wiki: 803 football, 416 basketball and 268 volleyball players; the whole football list is 162 KB of JSON, so a page shows about 50. Counting every player takes about 4 s for the three sports: once at the API's start, never per request.
- **Search** is T50's form (`?q=…&position=…&decade=…&sort=…&page=2`), by foreign name too (742 players have one).
- **For the mockups:** "ללא עמדה" is 107 football, 60 basketball, 76 volleyball players; goalkeepers have clean sheets and need a place when sorted by goals; volleyball points are often partial (`*`); old football goals follow T32's answer; a decade means he played in it; the default order must not open with the 162 players of one game.

## T33 Home page

Shows Maccabi's games on this date in all three sports; every item links to a page that exists; `/` is only a heading today. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day". That changes at midnight Israel time by itself, as pages are drawn per view (D132). The endpoint takes the day from the caller (`israelToday()`, D116) in its **path**: an answer to a query is not kept. With the API down just after midnight nothing is kept for the new day: plan for it, or home is the 503. The latest seasons: `/api/menu` has 4 per sport. Days with few games need a designed state (24 have under 5, none zero). One mockup includes a way to every season; if picked, T09 is absorbed.

## T11 Identity

- Groups names as the wiki does (`CanonicalName`, `CurrentName`). Covers clubs, competitions and venues; people are T28's. Venues that differ only by `אצטדיון` (6 pairs) join; on the whole wiki 24 clubs have two or more names (10 football, 1 basketball, 13 volleyball). Test renames go in the sample (`add_raw_file`, D111).
- The registry is written only through `output.write_registry` and `output.publish_registry` (D109). Retired IDs stay recorded: `IdRegistry` takes the highest ID in use plus one, so merging away the highest would hand it out again (D57).
- It rewrites the ID step, so it also splits `build()` and `dataset/validate.py` (524 lines after T49) and moves the competition and venue parts of `test_season_rules.py` to their own file.

## T42 Season leaders

- Lists: football appearances, goals, assists, cards; basketball points, rebounds, assists; volleyball points; names link to the player pages; it adds to the API, no new export. The per-player tallies exist (`domain/appearances.py`, `Totals`); the wiki splits these lists by ליגה / גביע / בינלאומי.
- **Game pages count a basketball stat as known from one stray value** (rebounds in 1980/81: 28 games with one player each). Use the rule of `appearances.py` there too: recorded when 2 or more Maccabi lines have a non-zero value (D115).
- **"Known" is one server rule:** the wiki stores an unrecorded basketball number as 0 (D96), so a list needs a minimum share of games with numbers (T32's answer). At 80%: basketball points 54 of 75 seasons, rebounds and assists 34; volleyball points 12 of 52, and not 2022/23 (71%).
- Football assists and cards cannot be proved complete: a note or a first season; assists are thin before the 1950s, Maccabi has no yellow cards before the 1970s. The mockups show what the lists add to the squad cards, else only the first five, and settle yellow and red cards together or apart.
- Partial lineups carry "לפי ההרכבים הידועים". Its own contents entry (a third part in `seasonToc`, one more line in a 600px-high window); it folds like T39's sections.

## Parked

- **T19 / T13, the shared card:** T19 needs T32 (a head-to-head over 9 seasons would mislead). The first of them moves the match card and its model (`season/game-card`) to `components/ui/` and `lib/`, with `nameParts` out of `lib/game/hero.ts` (D90); grouping and kind tabs stay in `season/`; the title badge (T35) and media icons (T40) go with the card. At the third user, `GAME_TITLE_LABEL` and `TITLE_LABEL` get one label helper. T13: filters in the URL, replacing the wiki's game-search form and categories; a cursor-paged endpoint; home / away has בית / חוץ / נייטרלי / רדיוס; technical results are a filter too. **404s (T18):** T19 needs its opponent IDs in `/api/pages` and a rule in `page-exists.ts` (so does a coach page with its own address), T13 a sport check for `/<sport>/games`.
- **T40:** agreed 2026-12-23; the rights question stays out (T34); the card stays one link. Version 1 only says what exists, with no links (the owner confirms at the start that this is enough); each icon has a Hebrew name for screen readers.
  - First measure what exists in basketball and volleyball and where video is recorded; the task lists each sport's icons. A type that cannot be matched to its game reliably waits.
  - **Matching:** football tickets name no game, so match by the exact date in the file name (2 dates on the whole wiki have two games); an unreadable date, or one that fits no game or two, gives no icon and a build warning. Programme icons follow the real files, not the wiki's broken lookup.
  - The export is sized for the whole wiki (after T32 it fetches only its own files) and gives `Job` in `cargo/snapshot.py` an explicit kind (songs, T49, are its latest special case). Test rows go in the sample through `add_raw_file`, never in the fixture on disk (D111).
- **T41** (health review, 2026-12-23): `openapi.json` must not change; the contract tests on the sample pass unchanged (D111). Also keyword arguments in `api/assemble.py`, enum-name tables derived from the enums, `SideName` and `PeriodKind` defined once, the season label to file name once (five copies). Rules now in `store/static.py` that a second store would repeat move out: who has a player page, song links, the menu's 4 newest seasons, a season's neighbours. `schemas.py` (615 lines) becomes a file per page.
- **T34:** as T30's canvas: the coach's photo replaces the silhouette, the team photo sits beside the staff card (under it on phones); with no photo the page stays as today; later photos follow the same answer. On the whole wiki 66 of 103 coaches (8.8 MB) and 123 of 231 seasons (138 MB) have a photo, as originals, no licence or credit in the files checked. Setting up R2 in the task makes it L. It also moves the CD cover out of `frontend/public/songs/` (D130).
- **T28:** the page name in `profiles.json` becomes the display name. 2 names appear in two sports on the whole wiki (`אורי כהן`, `נוימן`). A retired ID's `/players/<id>` answers 301 to the kept one, so the gate must know retired IDs (today: 404, not being in `/api/pages`); a merged person needs one page with a section per sport (a page is per ID today, `features.md`).
- **Postgres:** `schema/` first follows D95's departures. **T09** turns the grey "כל העונות" into a link; records are official only; with the full data the menu links 4 of each sport's 53 to 103 seasons.
- **Coach page:** the staff card's names link to it; no export. **Sports filter:** designed in the same task.
- **Site search:** a browser test for the header's search row on focus (T17's hand list).
- **T14:** today's season slug already fits all 231 season labels (T12); titles such as `משחק:…`, `עונת 1976/77`, `עונת 1937`, `עונת 1966/68`, `שיר:…` (some with a space after the colon, one song page with no prefix), normalised once (D45). Each song keeps its wiki page name and ID.
- **T20:** merges the icon files, the song page's icons and the fold's plus / minus (T39); first use: the game page's facts strip, icons in place of "תאריך", "שעה", "מגרש", "קהל", "סוג משחק", each label kept as the accessible name.

## Left from the 2026-12 code review (deleted; in git history)

No task: rename `/seasons/{season}/games` to `/seasons/{season}` (it returns the whole season page) before a second client uses it; `X-Powered-By` and security headers; `data/` grows with every re-export (176 MB on disk, 8 MB packed for the whole wiki, T12).
