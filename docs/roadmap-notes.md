# Roadmap notes

Per task of `roadmap.md`: measured numbers, the owner's answers, dependencies; what its row says is not repeated. Whole-wiki sizes and times: `data-pipeline.md`.

## Left from T56

- **The 503 under load, cause not proved:** on `next dev`, 1 of 10 requests to `/songs?kind=stands` failed. If it returns, read the gate's log line first; a task only if seen on a production build.

## For the owner, on the wiki

Only the owner edits the wiki; each fix arrives with the next export.

- **`ליגת החירום`** has a row in the football competitions list with `League` 0, so its 3 games of 1948 count as official but sit under "יתר המסגרות". `League` 1 moves them to "ליגה".
- **Nine shirt numbers above 99,** all basketball, shown as unknown: 399 for `ראשלצ` in three games of 2005 (53387, 53399, 53401), and Maccabi's 109 and 113 (53934), 109 (53982), 104 and 105 (54325), 133 (54355).
- **Season 1941/42** holds seven games of 1943 (March to October), so a coach's dates there reach 18.09.1943: do they belong to season `1943`?
- **`אריה ב'זרנו`:** the geresh looks misplaced.
- **Titles and their games:** 73 won titles have no game marked as the title game, and 2 marked games have no title. `mp-data build` lists them.

## T72 Safe export and a faster gate

- **Guard:** an export takes the seasons the wiki lists now, so a short answer drops seasons from the manifest and the build then drops their games; the fall check covers only captains and staff. Compare seasons and rows per sport with the manifest being replaced, before any file changes; the build compares games per sport with the `static/` it replaces. `--accept-fall` lets a real fall through.
- **Known stats once:** `recorded_stats` runs several times per basketball game. Kept once per game (`BoxscoreRows`), the slowest opponent page went from 70 to 41 ms, season 2011/12 from 44 to 26, Sharp from 46 to 20.
- **Gate:** 74 s at the end of T32, about 30 before. Measure the slowest tests first (`--durations`); `test_real_data.py` builds every page. Target 45 s; never by testing fewer games.

## T09 All seasons

- The owner said "not yet" on 2026-12-21, to be asked again after T32: now. 231 seasons, and the menu links only 4 of each sport's 53 to 103.
- **S:** `/api/sports/<sport>/seasons` already gives every season with its official record. Titles are not in it: add the season's won titles (`season_shelf`) to `SeasonSummary`; `SportRows` then carries the achievements. Mockups first.
- Turns the grey "כל העונות" into a link (`paths.sportsSeasons`); needs a rule for `/seasons` in `page-exists.ts` (T18). Ten start years have two labels (`1955`, `1955/56`): keep the API's order.

## T73 Old seasons tidy-up

- **"שיאנים":** in 48 seasons no list under "כל הרשמיים" reaches 80%. Open on the first tab that has a list; with none in any tab, one sentence and no tabs.
- **Blank screen under short pages:** `ui/page-toc` keeps the page at least a screen high (`100lvh`) on purpose: find what it protects (T38) before changing it.
- **Unknown numbers:** `*` on volleyball squad cards, a "–" note on volleyball player pages, "–" and not "בהרכב 0" when no lineup of his says who started.
- **Points:** basketball player 841 has 392 on the season card of 1960 and 387 on his page. The card adds every stored point, the page only those of games whose points are recorded. Both add every stored point, with `*`. Trap: points per game must not divide all the points by the recorded games only (T32 met this in football).

## T45 Info bar

The owner's request, 2026-12-24: nothing is built before the owner agrees every bar. Per bar: today's facts, what else the data gives and for which years. An unknown fact drops out. Shown today:

- **Season** (official games; `lib/season/hero.ts`): football ניצחונות (%), תיקו, הפסדים, שערים, רשתות נקיות; basketball ניצחונות (%), הפסדים, נקודות למשחק, הפרש למשחק; volleyball ניצחונות (%), הפסדים, מערכות, יחס מערכות.
- **Game** (`lib/game/hero.ts`), the same in all three: תאריך, שעה, מגרש, קהל, סוג משחק.
- **Player** (`lib/player/model.ts`): football שערים, שערים למשחק, בישולים, ניצחונות, תארים (a goalkeeper: רשתות נקיות, בהרכב, בישולים, ניצחונות, תארים); basketball נקודות, נקודות למשחק, אסיסטים, ניצחונות, תארים; volleyball נקודות, נקודות למשחק, שיא במשחק, ניצחונות, תארים.
- **Opponent** (`lib/opponent/model.ts`; follows the chosen name): ניצחונות, תיקו (basketball and volleyball: only when the club has a draw), הפסדים, שערים (basketball נקודות, volleyball מערכות), אחוז ניצחונות.
- **Clean-up:** delete the unused `ui/score-text.tsx` (`ScoreText`) and its mention in `conventions.md`; `scoreText` stays.

## T70 Tab icon

The full logo is unreadable at tab size: show the owner its star (needs a third place in D78) or a yellow "מ" on blue. Then drop the favicon exceptions in `e2e/sound.ts` and `page-check.mjs`.

## T55 Hovers and transitions

- 19 CSS files have hovers (recount at the start; T66's tile turns its drawing, 0.35 s), each with its own choice (underline, brightness, a 1.2 growth, nothing) and times from 0.14 to 0.6 s. List every clickable thing with its hover, press, focus and open / close; show the options live in a mock-up; then a few tokens (time, curve) and a rule in `conventions.md`. Reduced motion stays off, touch has no hover.
- **Focus outlines:** three files write out what `--focus-outline` holds (`video-card`, `words`, `tile-row`); six blue ones (`--color-focus-ring`) have no token.
- **T61's loader:** recount with its files (`fail-card` has a hover). Its times (logo 2.4 s, grey shapes 1.6 s) are the owner's choice; only the 0.15 s fade-in may take a token.

## T54 Richer tiles

- Today's tile (`ui/song-card`: picture, badges, name, one line) fits songs, not the other portals. `ui/tile-row` already takes any tile. First list what each portal must show on a tile; no opponent symbols (D78).
- **The tile takes plain data**, each page maps its own: today `ui/song-card.tsx` reads `lib/songs/` and through it `lib/song/`, two pages' folders.
- The loader's grey cards (`ui/skeleton`, T61) follow the tile's shape.

## T44 Players list

- Each row shows his seasons, games and goals / points; the page turns on the menu's "שחקנים" and the player page's breadcrumb; no export. An unknown sport is a 404 only with a sport check for `/<sport>/players` in `page-exists.ts` (T18); nothing in `/api/pages`.
- Measured on the whole wiki: 803 football, 416 basketball and 268 volleyball players; the whole football list is 162 KB of JSON, so a page shows about 50. Building all 1,487 pages takes 4.8 s: count once at the API's start (2.2 s to about 7 s, limit 30 s), never per request.
- **Filters as in T50** (D135, D137): the API answers a sport's whole list, the web server filters it from the address (`?q=…&position=…&decade=…&sort=…&show=100`). The box logic of `songs/filter-box.tsx` (typing delay, quick presses, Back) moves to a hook both boxes share. Search covers foreign names too (742 players have one).
- **For the mockups:** "ללא עמדה" is 107 football, 60 basketball, 76 volleyball players; goalkeepers have clean sheets and need a place when sorted by goals; volleyball points are often partial (`*`); old football goals are "–" or carry `*` (D152); a decade means he played in it; the default order must not open with the 162 players of one game.
- **While filtering (T61):** `ui/list-wait` always draws ten picture cards: give it a choice of grey shape, rows for this list and T58's. Wrap the results in it with the list's own words and its "show more" parameter in `keep`; its own `error.tsx`, in a route group (as `songs/(portal)/`) if pages sit below it.

## T33 Home page

Shows Maccabi's games on this date in all three sports; every item links to a page that exists; `/` is only a heading today. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day". That changes at midnight Israel time by itself, as pages are drawn per view (D132). The endpoint takes the day from the caller (`israelToday()`, D116) in its **path**: an answer to a query is not kept. With the API down just after midnight nothing is kept for the new day: plan for it, or home is the 503. The latest seasons: `/api/menu` has 4 per sport. Days with few games need a designed state (24 have under 5, none zero). One mockup includes a way to every season; if picked, T09 is absorbed.

## T51 Songs on the player page

- **Ask the owner first:** (1) list the songs on the season page too? Our suggestion: no, T68's tile leads to them. (2) Should the game page name a song first sung at that game (10 songs)?
- 251 player songs under 236 names; count at the start how many are on a player page. A name two people of one sport share gets no link, as on the song page.
- `SongIndex` already counts by season (`season_count`) and knows a player's songs. Page files never import each other (D134): the songs arrive in `PlayerRows`, and the shared row builder goes in `assemble.py` or its own file.

## T58 Opponents list

- Rows are the clubs that have a page (`club_index`, `api/opponent.py`): not friendlies-only, not `לא ידוע`. 286 football clubs on the whole wiki. One new endpoint with every name and `official_record`, counted once at the API's start; filtered as T44; turns on the breadcrumb's "יריבות". `/<sport>/opponents` needs a sport check in `page-exists.ts` (T18).
- `ui/list-wait` (T44's grey rows) and an `error.tsx` of its own, as T44.

## T57 Collectible numbers

- The muted tiles are on both pages (T66, T68); pass counts to `CollectTiles` (`items`), no address: no links until T69. Test the closed fold's total (the "fold" case checks only open).
- **Before the export:** T72's guard.
- **Measure first** items per sport and how many find their game; show the owner which tiles stay "(בקרוב)" (the total needs all four).
- **Cargo:** `Football_Game_Posters`, `Basketball_Game_Posters`, `Basketball_Game_Tickets`, `Basketball_Game_Scarfs`, `Volleyball_Game_Posters` have `fileName, gamePage`; `Scarves` has a `Game` field. No table was seen for football tickets and programmes (T40's note: match by date), basketball programmes, or volleyball beyond posters.
- **The export** covers every kind T40 needs, so the wiki is fetched once. **Answers carry counts only,** never items (100+ a group): T69's endpoint.
- An item counts for the game's season and opponent group (D140), official games only. A kind with no source in a sport stays muted; 0 is shown only where the export is known to cover it. A file with no certain game is not counted, with a build warning.

## Parked

- **T63:** the owner asked for "events report and dashboard" (2026-12-25); that it means visitors' use and errors is our assumption: ask first. Takes Sentry's free tier and the uptime alert to Telegram (D25) and picks the tool; consent comes first. The logs (D148) give server errors with their request ID; request lines are not page views (prefetches count), and searches, clicks and a reader's lost connection (T61) are never in them.
- **T20:**
  - Merges the icon files, the song page's icons and the fold's plus / minus (T39). The owner picks: an icon library, or one registry of our own SVGs.
  - 22 component files draw their own `<svg>`; the same two chevrons are in `songs/banner.tsx` and `ui/tile-row.tsx`.
- **T67:** decides where the log lines are kept, how long, and their rotation; collect stderr too (Next's own errors, crashes; D148). Sends HSTS where TLS ends (Caddy or Cloudflare), short `max-age` first; starts the API without `--docs` (T52).
- **T13:** uses the shared card (`ui/game-card`); as its third user, `GAME_TITLE_LABEL` and `TITLE_LABEL` get one label helper. Filters in the URL; a cursor-paged endpoint; home / away has בית / חוץ / נייטרלי / רדיוס; technical results are a filter too. **404s (T18):** a sport check for `/<sport>/games`.
- **T71:** the counts are official games only (T13's filter); a player's wins need a player filter and clean sheets their own, both built here. The season and opponent pages already hold all their games: first check whether a count can filter that list in place.
- **T40:** agreed 2026-12-23; the rights question stays out (T34); the card stays one link. The owner confirms at the start that no links is enough for version 1; each icon has a Hebrew name for screen readers.
  - First measure what exists in basketball and volleyball and where video is recorded; the task lists each sport's icons. A type that cannot be matched to its game reliably waits.
  - **Matching:** football tickets name no game: match by the exact date in the file name (2 dates on the whole wiki have two games); a date unreadable, or fitting no game or two, gives no icon and a build warning. Programme icons follow the real files, not the wiki's broken lookup.
  - The export is sized for the whole wiki (built in T57) and gives `Job` in `cargo/snapshot.py` an explicit kind (songs, T49, are its latest special case). Test rows go in the sample through `add_raw_file`, never in the fixture on disk (D111).
- **T53:** Cloudflare R2 on our own domain (D21, `stack.md`); the owner opens the account. Moves the song stills (about 1.6 MB), banner photos and CD cover (D130) out of `frontend/public/songs/`. Every picture address comes from `pictureUrl` (`lib/pictures.ts`, T50); long cache times, so a changed picture needs a new name; a re-runnable script uploads only what is missing. Tests and a local site must work without the storage. The rest of D21 stays out.
- **T69:** the owner first agrees how the items open; pictures from T53's storage. Then T57's tiles get their addresses.
- **T34:** as T30's canvas: the coach's photo replaces the silhouette, the team photo sits beside the staff card (under it on phones); with no photo the page stays as today. On the whole wiki 66 of 103 coaches (8.8 MB) and 123 of 231 seasons (138 MB) have a photo, as originals, no licence or credit in the files checked.
- **T28:** the page name in `profiles.json` becomes the display name. 2 names appear in two sports on the whole wiki (`אורי כהן`, `נוימן`). A retired ID's `/players/<id>` answers 301 to the kept one, so the gate must know retired IDs (today: 404); a merged person needs one page with a section per sport (a page is per ID today, `features.md`; with one ID in two sports, `RecordStore.player()` shows only the last in `Sport` order). Two keys on one ID (D57) is built here: `IdRegistry` refuses it today, and it takes the highest ID in use plus one, so a retired ID must stay recorded or merging away the highest would hand it out again; write only through `output.write_registry` / `publish_registry` (D109). T32 made the spelling tie rule: of several spellings the most quotes and geresh win, else the first met; for five opponents' players "the most frequent spelling with a geresh" would show another name: `יואל 'צ'חנוביץ'`, `ז'וז'ה פדרו`, `יז'י בז'צ'ק`, `ג'סמין הוקיץ'`, `ביצ'ניץ'`; the first two look like wiki typos.
- **Postgres:** `schema/` first follows D95's departures. The season and player rows still carry whole-sport lookups (`boxes`, `profiles`) and `song_index()` returns every song in memory: narrow them when the store is built. Who has a player page, the known seasons and the clubs with a page are worked out when the file store loads.
- **Coach page:** names link to it from the staff card and the game page (`TeamHeading`, `CoachesCard`); no export; needs a rule in `page-exists.ts` (T18). **Sports filter:** designed in the same task.
- **Competition and venue pages:** one page per group of names (D140); a rule in `page-exists.ts` (T18).
- **Site search:** a browser test for the header's search row on focus (T17's hand list).
- **T14:** today's season slug already fits all 231 season labels (T12); titles such as `משחק:…`, `עונת 1976/77`, `עונת 1937`, `עונת 1966/68`, `שיר:…` (some with a space after the colon, one song page with no prefix), normalised once (D45). Each song keeps its wiki page name and ID.

## Dropped by health reviews, to revisit

build problems as records (at sync); `data/` growing with every re-export (8 MB packed, T12); relaxing the no-`Date` rule; search-engine basics (launch phase); back-end naming polish, one breadcrumb type, per-page labels and `nav.ts` using `params.ts` (when next touched); subfolders in `components/game/` at a second user; one shared state for the contents list, folds and tabs; the 503 page's words in `labels.ts`; font-weight tokens; splitting `labels.ts` (still readable), or `validate.py` (when T57 adds a table); one label for the kind tabs of leaders and games (a few lines); one coaches and staff card (different content); Back onto a `#` entry: one typed by hand shows the wrong page, and from another page it lands at the target, not at the reader's place (T59); a 42px strip under the page loader on a phone with reduced motion, after a scripted jump (T61); a refresh while offline (needs a service worker, T61); one retry helper for `page-wait` and `list-wait` at a third user (T66).
