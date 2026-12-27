# Roadmap notes

Per task of `roadmap.md`: what its row does not say. Whole-wiki sizes and times: `data-pipeline.md`.

## Left from T56

- **The 503 under load, cause not proved:** on `next dev`, 1 of 10 requests to `/songs?kind=stands` failed. If it returns, read the gate's log line first; a task only if production shows it.

## For the owner, on the wiki

Only the owner edits the wiki; a fix arrives with the next export.

- **`ליגת החירום`** has a row in the football competitions list with `League` 0, so its 3 games of 1948 count as official but sit under "יתר המסגרות". `League` 1 moves them to "ליגה".
- **Nine shirt numbers above 99,** all basketball, shown as unknown: 399 for `ראשלצ` in three games of 2005 (53387, 53399, 53401), Maccabi's 109 and 113 (53934), 109 (53982), 104 and 105 (54325), 133 (54355).
- **Season 1941/42** holds seven games of 1943 (March to October): do they belong to season `1943`?
- **`אריה ב'זרנו`:** a misplaced geresh?
- **Titles and their games:** won titles with no marked title game, and the reverse: `mp-data build` lists them.
- **Two football posters** (9-12-1933, 13-4-1940): the tag names a game with the teams swapped, so they count for the season only. Also: 142 football posters name no game; the build lists them and its other item warnings.
- **Game page 51755** (25-03-1960, `הפועל תל אביב`): player 841's line says he did not play but holds 5 points; the score adds up without them.
- **Album categories** (T51; `mp-data build` lists them all): misspelled names ("ארהם גרנט", "אוסאמה חליאלה", "שחקן2=אבי כהן") match nobody, so those files are not counted.

## T95 One button, one focus outline

- **Done means nothing changes for the reader.** If the copies differ in look today, the owner sees before / after and picks. Paths: `frontend/src/components/`.
- **Yellow pill, four copies:** `songs/results`, `songs/filter-box`, `ui/banner/banner` (24px side padding), `titles/latest-section` (16px, a border). Two variants: `titles/how-many` (pale), `.other-link` in `titles/cabinet-page` (outlined). `ui/fail-card`'s blue button stays.
- **Outlines:** `globals.css` draws the yellow one everywhere; four rules repeat it (`cabinet-page` twice, `latest-section`, `opponent/name-toggle`). Three write out what `--focus-outline` holds (`song/video-card`, `song/words`, `ui/tile-row`). Five blue ones (`--color-focus-ring`) have no token: `record-table`, `career-table`, `section-card` twice, `tile-row`.
- **Wrong place:** three titles files import `BRANCH_ICON` from `shell/icons`; `titlesCount` (`lib/titles/model.ts`) equals `titlesCountText` (`lib/labels.ts`).

## T82 Player height and table links

- **Room:** basketball 2011/12 is 36.7 KB of 40; `season-size` checks.
- **Height:** `height_cm` is in the built profiles (basketball 358 of 407, volleyball 186 of 294): one new field, unknown shows nothing. Mockups only if the owner asks.
- **Links:** 92 of 103 unlinked basketball names in season tables differ in spelling (`הפועל גלבוע גליל` / `גלבוע גליל`): an alias list; the owner confirms the pairs (a wrong one links to the wrong club).

## T88 Large text on every page

- **Large text:** `e2e/large-text.spec.ts` checks sideways scroll at 200% on home, season, basketball game, player, song, titles portal and a cabinet. Missing: opponent, songs portal, football and volleyball games. First reproduce the 13 px scroll of a header chip at 390 (T57, T86): the chips' text is capped.
- **Until then** each new page (T33, T44) adds itself to that spec.
- **Guard:** a test that no CSS class is missing (the kind of slip T90's review caught). Not unused ones: many names are built from a variable.
- **Banner on a tablet** (T75's review): from 768 to about 1024 the end of the white paragraph runs over the bright photo on `/titles` and `/songs`. Widen the shade from 48rem to 64rem in `ui/banner/photo-band.module.css` (both use it); narrower text makes the banner taller. Show the owner 768 before / after.

## T93 Most titled players

- **One number:** as on his player page, every official title of a season he took part in (`api/player.py`). Move that rule to one place; count in T44's pass over the players.
- **Promotions** count on the player page but not in the cabinet (D151, D174): one rule, or a line to explain.
- **Ask the owner:** is one game in the season enough?
- **Measure first:** title seasons with no lineups undercount early players.

## T92 First and last games

- The wiki's profile has "אירועים בולטים": debut, first win, first goal, last game. Official games only; a current player has a latest game, not a last one.
- **First goal or basket** is left out when an earlier game he played has no recorded scorers (D152). Volleyball points are partial too: measure first, for the best scoring game as well.
- Not his full list of games (T13, T71). `PlayerRows` already holds his games and their box scores: new fields only. Room: player pages, 40 KB.

## T81 The season's story

- Basketball 2011/12 and 2024/25 have no story; football 2025/26 (35.3 KB, 4.7 of room) has a long one: the plan sets the opening's length, measuring that page first.
- **Where the text is:** about 51 of the 58 are football's, not fetched: `has_season_pages` (`cargo/config.py`) needs its own flag (football has no title prefix), the source has no `--only`; no new `Source` (T91). Basketball (3) and volleyball (4) are in `raw/cargo/season_pages/`. T80 reads the same text.
- **Parameter:** `סיכום העונה` in basketball, `סיכום עונה` in volleyball, empty on some pages; football's name is unchecked. Read the whole value: some have several lines. Pictures and file links are left out (D27); some stories are mostly those.

## T44 Players list

- **One page for all branches** (`/players`, branch as `?sport=`), as in the menu, its name for all and a ball for one (D157); settled in the mockups. Goals and points do not mix: for all branches, perhaps only name, seasons, games.
- Each row: his seasons, games and goals / points; also turns on the player page's breadcrumb; no export. No rule in `page-exists.ts` (T18), nothing in `/api/pages`; an unknown `?sport=` is handled as on `/songs`.
- 803 football, 416 basketball, 268 volleyball players; football's list is 162 KB of JSON, so a page shows about 50. Count once at the API's start, never per request, in one pass T93 shares (about 5 s more; at most 9.8, the time to build every player page; limit 30 s).
- **Filters as in T50** (D135, D137): the API answers the whole list, the web server filters it from the address (`?sport=…&q=…&position=…&decade=…&sort=…&show=100`). The box logic of `songs/filter-box.tsx` (typing delay, quick presses, Back) moves to a shared hook. Search covers foreign names too (742 players).
- **For the mockups:** "ללא עמדה" is 107 football, 60 basketball, 76 volleyball players; goalkeepers have clean sheets and need a place when sorted by goals; unknown clean sheets (D165) need a place in that sort; volleyball points are often partial (`*`); old football goals are "–" or carry `*` (D152); a decade means he played in it; the list must not open with the 162 players of one game.
- **While filtering (T61):** `ui/list-wait` always draws ten picture cards: add grey rows, for this list and T58's. Wrap the results in it with the list's own words, its "show more" parameter in `keep`; its own `error.tsx` in a route group (as `songs/(portal)/`): `/players/<id>` sits below it.

## T33 Home page

"On this day" covers all three sports; every item links to a page that exists. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day", which changes by itself at midnight Israel time (pages are drawn per view, D132). The endpoint takes the day from the caller (`israelToday()`, D116) in its **path**: an answer to a query is not kept. Plan for the API being down just after midnight (nothing kept yet), or home is the 503. Days with few games need a designed state (24 have under 5, none zero). The latest seasons (`/api/menu` has 4 per sport) matter more since T74: the menu links only the newest. **Ask the owner before drawing** a way to every season ("not yet" to T09, which it would absorb).

## T45 Info bar

- Values are 15px, bold (T90): mockups start there. Nothing is built before the owner agrees every bar (2026-12-24): today's facts, what else the data gives, for which years.
- **Shown today:** `lib/season/hero.ts` (per sport, official games), `lib/game/hero.ts` (the same in all three), `lib/player/model.ts` (per sport; a goalkeeper has his own), `lib/opponent/model.ts` (follows the chosen name; basketball and volleyball show draws only if any).
- A goalkeeper's bar leaves out "בהרכב" and "רשתות נקיות" when no lineup says who started (D165).

## T70 Tab icon

The full logo is unreadable at tab size: show the owner its star (needs a third place in D78) or a yellow "מ" on blue. Then drop the favicon exceptions of `e2e/sound.ts` and `page-check.mjs`.

## T09 All seasons

- The owner said "not yet" on 2026-12-21 and again on 2026-12-26 (T74). 234 seasons, 55 to 104 a sport.
- **S:** `/api/sports/<sport>/seasons` already gives every season with its official record. Add its won titles (`season_shelf`) to `SeasonSummary`; `SportRows` holds them since T75. Mockups first.
- **Menu (T74):** T09 points the name "עונות" (grey today; `paths.sportsSeasons`) and its balls (each on its branch's newest season) at the portal. A season board, shown but not judged: version 2 of https://claude.ai/artifact/LqcP5koFEpbuJVB2hnKdiX.
- Needs a rule for `/seasons` in `page-exists.ts` (T18). Ten start years have two labels (`1955`, `1955/56`): keep the API's order.

## T58 Opponents list

- Rows are the clubs that have a page (`club_index`, `api/opponent.py`; 286 in football): not friendlies-only, not `לא ידוע`. The endpoint gives every name and `official_record`, counted at the API's start; turns on the breadcrumb's "יריבות". **Not in the menu** (the wiki's has no such item, D157): the plan names another way in. `/<sport>/opponents` needs a sport check in `page-exists.ts` (T18).
- `ui/list-wait` and an `error.tsx` of its own, as T44.

## Parked

- **T89:** `static/<sport>/items.json` holds the game IDs of each item: one API field with counts.
  - **Ask the owner first:** (1) where on the page it sits; (2) a tile or a short line: nearly every such game has one ticket, so most tiles would say 1.
  - **Ask again:** the season section "פריטי אספנות" also holds the songs tile; does he want another title? Asked in T51, no answer.
- **T55:** 24 CSS files have hovers (recount first), each with its own effect and time (0.14 to 0.6 s). Show the options live in a mock-up; then times and curves become tokens and a rule in `conventions.md`. Reduced motion stays off, no hover on touch. T61's loader times (logo 2.4 s, grey shapes 1.6 s) are the owner's choice; only its 0.15 s fade-in may take a token.
- **T80:** read only the parameters `כתבה1` to `כתבה4`: 63 of 75 basketball pages, none in volleyball. Outside links in the prose are no articles. 92 of 97 links go to web.archive.org; that each opens an article is unchecked. Basketball 2011/12 (36.7 KB) has one: room is there.
- **T63:** the owner asked for "events report and dashboard"; visitors' use and errors is our reading: ask first. Takes Sentry's free tier and the Telegram uptime alert (D25); consent first. The logs (D148) give server errors by request ID; request lines are not page views (prefetches count), and searches, clicks and lost connections (T61) are not in them.
- **T20:** the branch icons already share one map (`shell/icons.tsx`, T74). In the facts strip screen readers still hear the words. Merges the icon files, the song page's icons and the fold's plus / minus. The owner picks: an icon library or our own SVGs in one registry.
- **T67:** the API held about 600 MB locally: size the server for it. Decides where logs are kept, how long, and their rotation; collect stderr too (Next's own errors, crashes; D148). Sends HSTS where TLS ends (Caddy or Cloudflare), short `max-age` first; starts the API without `--docs` (T52). Pages hold nothing personal: measure a short cache, and Brotli (Next's server gives gzip only; before T73 and T84 basketball 2011/12 was 39.8 KB in gzip, 33.8 in Brotli 4, 30.5 in Brotli 5: measure again).
- **T13:** uses the shared card (`ui/game-card`); as its third user, `GAME_TITLE_LABEL` and `TITLE_LABEL` get one label helper. Filters in the URL; a cursor-paged endpoint; home / away has בית / חוץ / נייטרלי / רדיוס; technical results filter too. One page for all branches or `/<sport>/games`: follows T44's answer (the second needs a sport check in `page-exists.ts`, T18).
- **T54:** today's tile (`ui/song-card`: picture, badges, name, one line) fits songs only; `ui/tile-row` already takes any tile. First list what each portal must show. The tile takes plain data, mapped by each page (today it reads `lib/songs/`, `lib/song/`). The loader's grey cards (`ui/skeleton`, T61) follow its shape. `player/song-tile` (T51) repeats the "still or clef" picture: one shared block.
- **T71:** the counts are official games only (T13's filter); a player's wins and clean sheets need filters of their own, built here. Season and opponent pages hold all their games: first check if a count can filter in place.
- **T40:** the rights question stays out (T34); the card stays one link. The owner first confirms version 1 without links; each icon has a Hebrew name for screen readers.
  - Posters, tickets, programmes and scarves are measured (T57). Still to measure: video, photos and press (not in `items.json`). A type with no reliable match to its game waits.
  - **Matching:** T57 stored the game IDs per item (`static/<sport>/items.json`), so no new export; a ticket for two games has both.
- **T53:** Cloudflare R2 on our own domain (D21, `stack.md`); the owner opens the account. Moves `public/players/photos/` (T86) and the song stills (about 1.6 MB), banner photos and CD cover (D130) out of `frontend/public/songs/`, and `public/titles/banner/` (about 670 KB, T75). Every address comes from `pictureUrl` (`lib/pictures.ts`, T50); a changed picture needs a new name (D158); a script uploads only what is missing. Tests and local sites work without it.
- **T87:** `ProfilePicture` is in `data/raw/cargo/lookups/{f,b,v}_profiles.json`: "ללא תמונה.png" means none, 49 name a file the wiki lacks, 43 wide photos need a face `position`. Originals 153 MB, small about 17 MB. Rights: D27 (the repo is private today, D127).
- **T69:** the links of the sticker and photo tiles on the player page (T51) belong here too. The owner first agrees how items open; pictures from T53's storage. Then T57's tiles get their addresses from the stored rows (files, names), no new export; stickers and photos need one, as `albums.json` holds only counts. In `collect-tiles.module.css` three pairs of tiles repeat their colours: name the three grounds once. Originals: tickets 1.2 GB, programmes 180 MB, posters 114 MB (sizes T53 too). With a list page per kind it turns on the menu's "כרטיסים ומנויים", "כרזות", "קלפים ומדבקות".
- **T34:** as T30's canvas: the coach's photo replaces the silhouette, the team photo sits beside the staff card (under it on phones); no photo, no change. 66 of 103 coaches (8.8 MB) and 123 of 231 seasons (138 MB) have a photo, as originals, no licence or credit in the files checked.
- **T28:** the page name in `profiles.json` becomes the display name. 2 names appear in two sports (`אורי כהן`, `נוימן`). A retired ID's `/players/<id>` answers 301 to the kept one, so the gate must know retired IDs (today: 404); a merged person needs one page with a section per sport (`features.md`; with one ID in two sports, `RecordStore.player()` shows only the last in `Sport` order). Two keys on one ID (D57) is built here: `IdRegistry` refuses it today, and it takes the highest ID in use plus one, so a retired ID stays recorded, or the highest is handed out again; write through `output.write_registry` / `publish_registry` (D109). The spelling tie rule is D156's.
- **Postgres:** `schema/` first follows D95's departures. The season and player rows still carry whole-sport lookups (`boxes`, `profiles`) and `song_index()` returns every song in memory: narrow them when the store is built. The menu and the sport counts read every game of a sport (`api/site.py`): give them a small query.
- **Coach page:** names link to it from the staff card and the game page (`TeamHeading`, `CoachesCard`); no export; needs a rule in `page-exists.ts` (T18). The menu's "אנשי צוות" (football and volleyball only) needs a list page.
- **Competition and venue pages:** one page per group of names (D140); a rule in `page-exists.ts` (T18). The menu's "מפעלים" and "מתקנים" need a list page each.
- **Site search:** a browser test for the header's search row on focus (T17's hand list).
- **T14:** today's season slug already fits all 234 seasons; titles such as `משחק:…`, `עונת 1976/77`, `עונת 1937`, `עונת 1966/68`, `שיר:…` (some with a space after the colon, one song with none), normalised once (D45). Each song keeps its wiki page name and ID.

## Dropped by health reviews, to revisit

build problems as records (at sync); a season page by competition (T21, owner); `data/` growing with every re-export (8 MB packed, T12); relaxing the no-`Date` rule; search-engine basics (launch phase); back-end naming polish, one breadcrumb type, per-page labels and `nav.ts` using `params.ts` (when next touched); subfolders in `components/game/` at a second user; one shared state for the contents list, folds and tabs; the 503 page's words in `labels.ts`; splitting `labels.ts` (still readable); Back onto a `#` entry: one typed by hand shows the wrong page, and from another page it lands at the target, not at the reader's place (T59); a refresh while offline (needs a service worker, T61); one retry helper for `page-wait` and `list-wait` at a third user (T66); the scroll hint, twice in CSS, at a third user; the heroes' same rows, with the coach or competition page; `DataTable`'s ten options, at the next one.
