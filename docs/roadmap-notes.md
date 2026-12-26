# Roadmap notes

Per task of `roadmap.md`: what its row does not say. Whole-wiki sizes and times: `data-pipeline.md`.

## Left from T56

- **The 503 under load, cause not proved:** on `next dev`, 1 of 10 requests to `/songs?kind=stands` failed. If it returns, read the gate's log line first; a task only if seen on a production build.

## For the owner, on the wiki

Only the owner edits the wiki; each fix arrives with the next export.

- **`ליגת החירום`** has a row in the football competitions list with `League` 0, so its 3 games of 1948 count as official but sit under "יתר המסגרות". `League` 1 moves them to "ליגה".
- **Nine shirt numbers above 99,** all basketball, shown as unknown: 399 for `ראשלצ` in three games of 2005 (53387, 53399, 53401), and Maccabi's 109 and 113 (53934), 109 (53982), 104 and 105 (54325), 133 (54355).
- **Season 1941/42** holds seven games of 1943 (March to October): do they belong to season `1943`?
- **`אריה ב'זרנו`:** the geresh looks misplaced.
- **Titles and their games:** 73 won titles have no game marked as the title game, and 2 marked games have no title. `mp-data build` lists them.

## T77 Faster opening

T76's numbers, on a slow phone (±100 ms).

- **Opponent pages:** they show at 1,564 to 1,772 ms (three measured, twice), games at 1,008 to 1,156, for about 20 KB more (0.1 s). Suspect, not proven: `games-table.tsx` is a client component that draws every game with a link, and `opponent-scope.tsx` sends the whole model.
- **Styles:** every page loads the same three files, 23.5 KB gzipped, though about half of our component CSS is for one page type. Idea, untried: `experimental.cssChunking: 'graph'` in Next; estimate 8 to 11 KB less, about 50 ms.
- **Prefetching:** no link in `frontend/src` sets `prefetch`, so Next asks ahead for the links in view, long lists too; the speed check prints how many. **Condition (product):** when it is cut, also time the click to the next page. Fans move from game to player to season: those clicks must not get slower.
- **Not here:** script is 148 KB on the home page, about 135 of it React and Next; our part is not worth cutting. Blocking time is 120 to 700 ms on every page.

## T72 Safe export and a faster gate

- **Guard:** a short answer from the wiki drops seasons from the manifest and the build then drops their games; the fall check covers only captains and staff. Compare seasons and rows per sport with the old manifest before any file changes; the build compares games per sport with the old `static/`. `--accept-fall` lets a real one through.
- **Page size:** the limit is 30 KB gzipped (`frontend.md`); over it: football 2025/26 30.4, basketball 2025/26 31.7, at least 8 basketball seasons. Basketball opponent 533: 33.4 KB against 32 (T76). Measure all 231 once, by a script, no browser. **Open owner question:** raise it to 34 KB (tech lead's proposal: 1.7 KB is not felt) or cut, first the season leaders, 5 to 6 KB (D143)?
- **Gate:** 74 s at the end of T32, about 30 before. Slowest tests first (`--durations`); `test_real_data.py` builds every page. Target 45 s, never by testing fewer games.

## T73 Old seasons tidy-up

- **"שיאנים":** in 48 seasons no list under "כל הרשמיים" reaches 80%. Open on the first tab that has a list; with none in any tab, one sentence and no tabs.
- **Blank screen under short pages:** `ui/page-toc` keeps the page at least a screen high (`100lvh`) on purpose: find what it protects (T38) before changing it.
- **Unknown numbers:** `*` on volleyball squad cards, a "–" note on volleyball player pages, "–" and not "בהרכב 0" when no lineup of his says who started.
- **Points:** basketball player 841 has 392 on the season card of 1960 and 387 on his page. The page adds only games whose points are recorded; both should add every stored point, with `*`. Trap: points per game must not divide all the points by the recorded games only (T32 met this in football).
- **Code:** the "is this number known" rules (`domain/appearances.py:130-230`) move to their own file; the module is at 444 lines.

## T57 Collectible numbers

- Pass counts to `CollectTiles` (`items`), no address: no links until T69. Test the closed fold's total (the "fold" case checks only open).
- **Measure first** items per sport and how many find their game; show the owner which tiles stay "(בקרוב)" (the total needs all four).
- **Cargo:** `Football_Game_Posters`, `Basketball_Game_Posters`, `Basketball_Game_Tickets`, `Basketball_Game_Scarfs`, `Volleyball_Game_Posters` have `fileName, gamePage`; `Scarves` has a `Game` field. No table was seen for football tickets and programmes (T40's note: match by date), basketball programmes, or volleyball beyond posters.
- **The export** covers every kind T40 needs, so the wiki is fetched once. **Answers carry counts only,** never items (100+ a group): T69's endpoint.
- An item counts for the game's season and opponent group (D140), official games only. A kind with no source in a sport stays muted; 0 is shown only where the export is known to cover it. A file with no certain game is not counted, with a build warning.

## T75 Titles

- One page with a branch filter, as the songs portal; the handball ball stays grey (no data).
- About 245 raw rows are marked won (basketball 126, football 84, volleyball 35), some perhaps unofficial: `season_shelf` keeps the official ones. No export.
- Promotions stand apart from championships (D151). A year links to its season, not the final: 73 won titles have no game marked.
- T09 needs the titles per season too: share that part.

## T44 Players list

- **One page for all branches** (`/players`, branch as `?sport=`), because the menu's name stands for all and each ball for one (D157); settled in the mockups. Goals and points do not mix: with all branches, perhaps only name, seasons, games.
- Each row shows his seasons, games and goals / points; also turns on the player page's breadcrumb; no export. `/players` needs no rule in `page-exists.ts` (T18) and nothing in `/api/pages`; an unknown `?sport=` is handled as on `/songs`.
- 803 football, 416 basketball, 268 volleyball players; the whole football list is 162 KB of JSON, so a page shows about 50. Building all 1,487 pages takes 4.8 s: count once at the API's start (2.2 s to about 7 s, limit 30 s), never per request.
- **Filters as in T50** (D135, D137): the API answers the whole list, the web server filters it from the address (`?sport=…&q=…&position=…&decade=…&sort=…&show=100`). The box logic of `songs/filter-box.tsx` (typing delay, quick presses, Back) moves to a hook both boxes share. Search covers foreign names too (742 players have one).
- **For the mockups:** "ללא עמדה" is 107 football, 60 basketball, 76 volleyball players; goalkeepers have clean sheets and need a place when sorted by goals; volleyball points are often partial (`*`); old football goals are "–" or carry `*` (D152); a decade means he played in it; the default order must not open with the 162 players of one game.
- **While filtering (T61):** `ui/list-wait` always draws ten picture cards: add grey rows, for this list and T58's. Wrap the results in it with the list's own words and its "show more" parameter in `keep`; its own `error.tsx`, in a route group (as `songs/(portal)/`), as `/players/<id>` sits below it.

## T33 Home page

"On this day" covers all three sports; every item links to a page that exists. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day", which changes at midnight Israel time by itself, as pages are drawn per view (D132). The endpoint takes the day from the caller (`israelToday()`, D116) in its **path**: an answer to a query is not kept. Plan for the API being down just after midnight (nothing kept for the new day), or home is the 503. Days with few games need a designed state (24 have under 5, none zero). The latest seasons (`/api/menu` has 4 per sport) matter more since T74: the menu links only the newest. **Ask the owner before drawing** a way to every season (he said "not yet" to T09, which it would absorb).

## T51 Songs on the player page

- **Ask the owner first:** (1) list the songs on the season page too? Our suggestion: no, T68's tile leads to them. (2) Should the game page name a song first sung at that game (10 songs)?
- 251 player songs under 236 names; count at the start how many are on a player page. A name two people of one sport share gets no link, as on the song page.
- `SongIndex` already counts by season (`season_count`) and knows a player's songs. Page files never import each other (D134): the songs arrive in `PlayerRows`, and the shared row builder goes in `assemble.py` or its own file.

## T45 Info bar

- Nothing is built before the owner agrees every bar (2026-12-24). Per bar, today's facts, what else the data gives and for which years.
- **Shown today:** `lib/season/hero.ts` (per sport, official games), `lib/game/hero.ts` (the same in all three), `lib/player/model.ts` (per sport; a goalkeeper has his own), `lib/opponent/model.ts` (follows the chosen name; basketball and volleyball show draws only when there is one).
- **Clean-up:** delete the unused `ui/score-text.tsx` (`ScoreText`) and its mention in `conventions.md`; `scoreText` stays.

## T70 Tab icon

The full logo is unreadable at tab size: show the owner its star (needs a third place in D78) or a yellow "מ" on blue. Then drop the favicon exceptions in `e2e/sound.ts` and `page-check.mjs`.

## T09 All seasons

- The owner said "not yet" on 2026-12-21 and again on 2026-12-26 (T74). 231 seasons, 53 to 103 a sport.
- **S:** `/api/sports/<sport>/seasons` already gives every season with its official record. Add its won titles (`season_shelf`) to `SeasonSummary`; `SportRows` then carries the achievements. Mockups first.
- **Menu (T74):** T09 points the name "עונות" (grey today; `paths.sportsSeasons`) and its balls (each on its branch's newest season) at the portal. A season board (a row per decade, title years in yellow) was shown, not judged: version 2 of https://claude.ai/artifact/LqcP5koFEpbuJVB2hnKdiX.
- Needs a rule for `/seasons` in `page-exists.ts` (T18). Ten start years have two labels (`1955`, `1955/56`): keep the API's order.

## T55 Hovers and transitions

- 19 CSS files have hovers (recount at the start), each with its own choice (underline, brightness, a 1.2 growth, a turn, nothing) and its own time, 0.14 to 0.6 s. List every clickable thing with its states; show the options live in a mock-up; then the times and curves become a few tokens, with a rule in `conventions.md`. Reduced motion stays off, touch has no hover.
- **Focus outlines:** three files write out what `--focus-outline` holds (`video-card`, `words`, `tile-row`); six blue ones (`--color-focus-ring`) have no token.
- **T61's loader:** its times (logo 2.4 s, grey shapes 1.6 s) are the owner's choice; only the 0.15 s fade-in may take a token.

## T58 Opponents list

- Rows are the clubs that have a page (`club_index`, `api/opponent.py`; 286 in football): not friendlies-only, not `לא ידוע`. The endpoint gives every name and `official_record`, counted once at the API's start; turns on the breadcrumb's "יריבות". **Not in the menu** (the wiki's has no such item, D157): the plan names another way in. `/<sport>/opponents` needs a sport check in `page-exists.ts` (T18).
- `ui/list-wait` and an `error.tsx` of its own, as T44.

## Parked

- **T63:** the owner asked for "events report and dashboard"; visitors' use and errors is our reading: ask first. Takes Sentry's free tier and the uptime alert to Telegram (D25) and picks the tool; consent comes first. The logs (D148) give server errors with their request ID; request lines are not page views (prefetches count); searches, clicks and a reader's lost connection (T61) are never in them.
- **T20:** the branch icons already share one map (`shell/icons.tsx`, T74). In the facts strip screen readers still hear the words.
  - Merges the icon files, the song page's icons and the fold's plus / minus (T39). The owner picks: an icon library, or one registry of our own SVGs. 22 component files draw their own `<svg>`.
- **T67:** decides where logs are kept, how long, and their rotation; collect stderr too (Next's own errors, crashes; D148). Sends HSTS where TLS ends (Caddy or Cloudflare), short `max-age` first; starts the API without `--docs` (T52). Pages hold nothing personal: measure a short cache in front of the server, and Brotli (Next's own server gives gzip).
- **T13:** uses the shared card (`ui/game-card`); as its third user, `GAME_TITLE_LABEL` and `TITLE_LABEL` get one label helper. Filters in the URL; a cursor-paged endpoint; home / away has בית / חוץ / נייטרלי / רדיוס; technical results are a filter too. One page for all branches or `/<sport>/games`: follows T44's answer (the second needs a sport check in `page-exists.ts`, T18).
- **T54:** today's tile (`ui/song-card`: picture, badges, name, one line) fits songs only; `ui/tile-row` already takes any tile. First list what each portal must show. The tile takes plain data, each page maps its own (today it reads `lib/songs/` and `lib/song/`). The loader's grey cards (`ui/skeleton`, T61) follow its shape.
- **T71:** the counts are official games only (T13's filter); a player's wins need a player filter and clean sheets their own, both built here. The season and opponent pages already hold all their games: first check whether a count can filter that list in place.
- **T40:** the rights question stays out (T34); the card stays one link. The owner first confirms that no links is enough for version 1; each icon has a Hebrew name for screen readers.
  - First measure what exists in basketball and volleyball and where video is recorded. A type that cannot be matched to its game reliably waits.
  - **Matching:** football tickets name no game: match by the exact date in the file name (2 dates have two games); a date unreadable, or fitting no game or two, gives no icon and a build warning. Programme icons follow the real files, not the wiki's broken lookup.
  - The export (built in T57) gives `Job` in `cargo/snapshot.py` an explicit kind (songs are its latest special case).
- **T53:** Cloudflare R2 on our own domain (D21, `stack.md`); the owner opens the account. Moves the song stills (about 1.6 MB), banner photos and CD cover (D130) out of `frontend/public/songs/`. Every picture address comes from `pictureUrl` (`lib/pictures.ts`, T50); long cache times, so a changed picture needs a new name; a script uploads only what is missing. No component changes; tests and a local site must work without the storage.
- **T69:** the owner first agrees how the items open; pictures from T53's storage. Then T57's tiles get their addresses. With a list page per kind it turns on the menu's "כרטיסים ומנויים", "כרזות", "קלפים ומדבקות".
- **T34:** as T30's canvas: the coach's photo replaces the silhouette, the team photo sits beside the staff card (under it on phones); with no photo the page stays as today. 66 of 103 coaches (8.8 MB) and 123 of 231 seasons (138 MB) have a photo, as originals, no licence or credit in the files checked.
- **T28:** the page name in `profiles.json` becomes the display name. 2 names appear in two sports (`אורי כהן`, `נוימן`). A retired ID's `/players/<id>` answers 301 to the kept one, so the gate must know retired IDs (today: 404); a merged person needs one page with a section per sport (a page is per ID today, `features.md`; with one ID in two sports, `RecordStore.player()` shows only the last in `Sport` order). Two keys on one ID (D57) is built here: `IdRegistry` refuses it today, and it takes the highest ID in use plus one, so a retired ID must stay recorded or merging away the highest would hand it out again; write only through `output.write_registry` / `publish_registry` (D109). The spelling tie rule is D156's; "the most frequent spelling with a geresh" would show another name for five opponents' players.
- **Postgres:** `schema/` first follows D95's departures. The season and player rows still carry whole-sport lookups (`boxes`, `profiles`) and `song_index()` returns every song in memory: narrow them when the store is built. The menu and the sport counts read every game of a sport (`api/site.py`): give them their own small query. Who has a player page, the known seasons and the clubs with a page are worked out when the file store loads.
- **Coach page:** names link to it from the staff card and the game page (`TeamHeading`, `CoachesCard`); no export; needs a rule in `page-exists.ts` (T18). The menu's "אנשי צוות" (football and volleyball only) needs a list page.
- **Competition and venue pages:** one page per group of names (D140); a rule in `page-exists.ts` (T18). The menu's "מפעלים" and "מתקנים" need a list page each.
- **Site search:** a browser test for the header's search row on focus (T17's hand list).
- **T14:** today's season slug already fits all 231 season labels (T12); titles such as `משחק:…`, `עונת 1976/77`, `עונת 1937`, `עונת 1966/68`, `שיר:…` (some with a space after the colon, one song page with no prefix), normalised once (D45). Each song keeps its wiki page name and ID.

## Dropped by health reviews, to revisit

build problems as records (at sync); a season page by competition (T21, owner); `data/` growing with every re-export (8 MB packed, T12); relaxing the no-`Date` rule; search-engine basics (launch phase); back-end naming polish, one breadcrumb type, per-page labels and `nav.ts` using `params.ts` (when next touched); subfolders in `components/game/` at a second user; one shared state for the contents list, folds and tabs; the 503 page's words in `labels.ts`; font-weight tokens; splitting `labels.ts` (still readable), or `validate.py` (when T57 adds a table); one label for the kind tabs of leaders and games (a few lines); one coaches and staff card (different content); Back onto a `#` entry: one typed by hand shows the wrong page, and from another page it lands at the target, not at the reader's place (T59); a 42px strip under the page loader on a phone with reduced motion, after a scripted jump (T61); a refresh while offline (needs a service worker, T61); one retry helper for `page-wait` and `list-wait` at a third user (T66).
