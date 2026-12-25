# Roadmap notes

Per task of `roadmap.md`: measured numbers, the owner's answers, dependencies; what its row says is not repeated. Whole-wiki sizes and times: `data-pipeline.md`.

## Left from T56

- **The 503 under load, cause not proved:** on `next dev`, 1 of 10 requests to `/songs?kind=stands` failed. If it returns, read the gate's log line first; a task only if seen on a production build.

## T32 The whole wiki

The owner answers four questions at the start, each with our suggestion:

1. **Volleyball's four competitions** with no row on the wiki (`ליגה א`, `ליגה ב`, `ליגה ארצית`, `מגן ההתאחדות`: 7 title entries, 1 game, 57939; the wiki is not edited, D100). Suggestion: not official, so out of `SHELF_ORDER` too; else second-tier wins show as "אליפות", with two false doubles. First settle whether `ליגה ארצית` is the lookup's `הליגה הארצית`.
2. **Football's `ליגת החירום`**, three games of 1948 (72518 to 72520): official or not is the owner's decision.
3. **Two shares of known numbers.** 80% to name a season's top scorer (T30) or leader (T42): under it are 13 old football seasons and at least six volleyball ones; it keeps basketball points in 54 of 75 seasons, rebounds and assists in 34, volleyball points in 12 of 52 (not 2022/23, 71%). Half to show a player's own total, as now (`MIN_SHARE_RECORDED`, D115): 80% there would hide some of Sharp's career totals, recorded in 78-90% of his games. **Game pages** still count a basketball stat as known from one stray value: use D115's rule there too (2 or more Maccabi lines).
4. **Old football players** show 0 where the wiki may only lack the number (12871, 1929 to 1933). Suggestion: goals "–" for a season with too few known scorers, `*` on a total with such gaps; assists and cards "–" before a first season the owner picks.

- **The nine committed seasons:** save every season's and game's API answer before and compare after (as T29 did); explain every difference. The committed `ids.json` keeps every ID. A changed club name in "לפי יריבה" can be right (`group_name` follows the latest game, D140); `opponent.id` must not change.
- **Expected refusals,** 11 in a trial build of 2026-12-25: games 72518 to 72520 and 57939, and the 7 volleyball title entries; any other is new.
- **Small check to add:** `validate_groups` refuses a `group_name` that is no name in its group, with one test.
- **Data:** a warning for shirt numbers above 99 (T29 drops them); 10 old volleyball seasons have hand-written squad lists (`סגל=`). A cup played twice in a season shows its year (`edition`); `title-shelf.tsx` keys cards by competition name, so 1966/68's two `גביע המדינה` need another key.
- **Export:** fresh, with T35's `title_games` and T49's `songs` files (about 15 requests); `data/chords/` (none yet) is hand-written: carry it over, never overwrite it. Run `song-stills.mjs` after it for new songs and look at the repeats it lists (D136). Hand the owner the title-gaps list (74 won titles with no marked game, 3 marked with no won title); it does not block.
- **Tests (D111):** only `test_real_data.py` and `test_static_up_to_date.py` read the committed data; the full rebuild test runs in CI only. Measure both again (34 s and about 60 s, before T29). Not invariants (true on the slice only): seasons in date order (9 overlaps), an awarded game has no boxscore (8 do), coaches' games equal the record (95 seasons differ), players' points within the record.
- **Checks:** by hand with `page-check` on the committed data: wiki pages Zahavi 12974, Sharp 12037, Sokolov 969 at 390 and 1280; a goalkeeper, a player with no profile, one with no titles, one with one game; a few player songs and the 10 with a premiere game, whose links turn on (D128); the 14 title badges, none in football 2021/22 and volleyball 1976/77; 1937/38, the 1930s; new cases: a game with unknown home / away, one with a coach and no lineup (D145), 1966/68's repeated cup; and the page weight budget (T17): `--max-kb=25` on Sharp's player page, `--max-kb=30` on a season page (26.7 to 28.4 KB since T42), and measure the largest club's opponent page again with T60's lists (246 games; page the table only if too heavy). **Kept answers (T18):** measure the web server's memory with the whole wiki (estimate: 105 MB of answers; `CAP_BYTES` is 64 MB). GitHub reads only the first 3,000 changed files of a push: run a skipped workflow by hand (D123).
- **Docs:** `data-pipeline.md` has 45 bytes left: cut its "The first slice" section, which this task ends.

## T59 Small fixes from the health review

- **Plain `#` links and Back** (not reproduced; T19's review met it: a `#` link, another page, Back: the wrong page stays): the skip link (`app/layout.tsx`, every page) and the song page's (`about-section.tsx`, `runs.tsx`, `words-section.tsx`). First a failing browser test for each; if it passes, no fix.
- **Song links: not simply `jumpTo`** (`ui/jump.ts`): it adds no history entry, so Back would no longer return from a note to the line. The "↩" covers only some notes; check sources too. **The skip link must work before scripts load.**
- `warnings` in `teams.collect` becomes required: a caller without it loses the warning about disagreeing club groups.
- `reducedMotion()`: keep `ui/jump.ts`'s, drop `songs/banner.tsx`'s.
- **The axe wait** (the race fixed in `opponent.spec.ts`): `e2e/pages.spec.ts` (sections closed) and `e2e/legend.spec.ts` (768, 1280) run axe while the header may still change colour. `axeViolations` (`e2e/sound.ts`) waits two frames, then until no animation runs; `opponent.spec.ts` keeps only its scroll to the top.
- **Models built twice a page:** `game/boxscore.tsx`, then again in `basketball-stats`, `volleyball-points`, `period-strip`. Pass the model down, as football does.
- Stale comments call the leaders block the season's only: `ui/leaders/leader-tabs.tsx`, `lib/leaders.ts`.
- **Two checks left from T60:** the foot at row 30 ("30 הראשונים מתוך …"; a render test if the sample would need many rows), and in the opponent page's Back test the open tab.

## T45 Info bar

The owner's request, 2026-12-24: nothing is built before the owner agrees every bar. Per bar: today's facts, what else the data gives and for which years. An unknown fact drops out. Shown today:

- **Season** (official games; `lib/season/hero.ts`): football ניצחונות (%), תיקו, הפסדים, שערים, רשתות נקיות; basketball ניצחונות (%), הפסדים, נקודות למשחק, הפרש למשחק; volleyball ניצחונות (%), הפסדים, מערכות, יחס מערכות.
- **Game** (`lib/game/hero.ts`), the same in all three: תאריך, שעה, מגרש, קהל, סוג משחק.
- **Player** (`lib/player/model.ts`): football שערים, שערים למשחק, בישולים, ניצחונות, תארים (a goalkeeper: רשתות נקיות, בהרכב, בישולים, ניצחונות, תארים); basketball נקודות, נקודות למשחק, אסיסטים, ניצחונות, תארים; volleyball נקודות, נקודות למשחק, שיא במשחק, ניצחונות, תארים.
- **Opponent** (`lib/opponent/model.ts`; follows the chosen name): ניצחונות, תיקו (basketball and volleyball: only when the club has a draw), הפסדים, שערים (basketball נקודות, volleyball מערכות), אחוז ניצחונות.

## T55 Hovers and transitions

- 14 CSS files have hovers (recount at the start), each with its own choice (underline, brightness, a 1.2 growth, nothing) and times from 0.14 to 0.6 s. List every clickable thing with its hover, press, focus and open / close; show the options live in a mock-up; then a few tokens (time, curve) and a rule in `conventions.md`. Reduced motion stays off, touch has no hover.
- **Focus outlines:** three files write out what `--focus-outline` holds (`video-card`, `words`, `tile-row`); six blue ones (`--color-focus-ring`) have no token.

## T61 Loading and error states

- The error pages have no retry and there is no `loading.tsx`. It streams: check that a missing page still answers 404 (T18) and shows with scripts off.

## T62 Logger

- Only D25's JSON logs (the rest: T63). No personal data in a log.

## T54 Richer tiles

- Today's tile (`ui/song-card`: picture, badges, name, one line) fits songs, not the other portals. `ui/tile-row` already takes any tile; `opponent/collect-tiles.module.css` repeats its scroll row: share it. First list what each portal must show on a tile; no opponent symbols (D78).
- **The tile takes plain data**, each page maps its own: today `ui/song-card.tsx` reads `lib/songs/` and through it `lib/song/`, two pages' folders.

## T44 Players list

- Each row shows his seasons, games and goals / points; the page turns on the menu's "שחקנים" and the player page's breadcrumb; no export. An unknown sport is a 404 only with a sport check for `/<sport>/players` in `page-exists.ts` (T18); nothing in `/api/pages`.
- Measured on the whole wiki: 803 football, 416 basketball and 268 volleyball players; the whole football list is 162 KB of JSON, so a page shows about 50. Counting every player takes about 4 s for the three sports: once at the API's start, never per request.
- **Filters as in T50** (D135, D137): the API answers a sport's whole list, the web server filters it from the address (`?q=…&position=…&decade=…&sort=…&show=100`). The box logic of `songs/filter-box.tsx` (typing delay, quick presses, Back) moves to a hook both boxes share. Search covers foreign names too (742 players have one).
- **For the mockups:** "ללא עמדה" is 107 football, 60 basketball, 76 volleyball players; goalkeepers have clean sheets and need a place when sorted by goals; volleyball points are often partial (`*`); old football goals follow T32's answer; a decade means he played in it; the default order must not open with the 162 players of one game.

## T51 Songs on the player and season pages

- **Shown today**, on the nine seasons: 40 of the 251 player songs, on 38 players' pages (at most 3 each); 12 season songs (football 2021/22 has 6 and 1976/77 one, basketball 2011/12 has 5). After T32 up to 24 in a season (football 2007/08).
- The API matches songs to players and seasons at its start (`SongIndex`): a lookup by season, one field in each of the two answers, one shared block of T50's song card, as T54 leaves it. A name two people of one sport share gets no link, as on the song page.
- Page files never import each other (D134), so `season.py` and `player.py` cannot import `song.py`: the songs arrive in `SeasonRows` and `PlayerRows`, and the shared row builder goes in `assemble.py` or its own file, like `squad.py`.
- **Product manager, at the start:** a season's songs as a row of cards (`ui/tile-row`) or a compact list? Also its title songs (the win season, `עונת זכיה`)? Where on the season page, and with an entry in the contents list?

## T33 Home page

Shows Maccabi's games on this date in all three sports; every item links to a page that exists; `/` is only a heading today. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day". That changes at midnight Israel time by itself, as pages are drawn per view (D132). The endpoint takes the day from the caller (`israelToday()`, D116) in its **path**: an answer to a query is not kept. With the API down just after midnight nothing is kept for the new day: plan for it, or home is the 503. The latest seasons: `/api/menu` has 4 per sport. Days with few games need a designed state (24 have under 5, none zero). One mockup includes a way to every season; if picked, T09 is absorbed.

## Parked

- **T58:**
  - Rows are the clubs that have a page (`club_index`, `api/opponent.py`): not friendlies-only, not `לא ידוע`. 286 football clubs on the whole wiki. One new endpoint with every name and `official_record`, counted once at the API's start; filtered as T44; turns on the breadcrumb's "יריבות". `/<sport>/opponents` needs a sport check in `page-exists.ts` (T18).
- **T57:**
  - T19 built the four tiles muted, with a place for the number; the owner first agrees how the items open.
  - **Cargo:** `Football_Game_Posters`, `Basketball_Game_Posters`, `Basketball_Game_Tickets`, `Basketball_Game_Scarfs`, `Volleyball_Game_Posters` have `fileName, gamePage`; `Scarves` has a `Game` field. No table was seen for football tickets or programmes: T40's note covers matching those by date. Measure first how many items each sport has and how many find their game.
  - **The export** covers every kind T40 needs (its note below), so the wiki is fetched once.
  - An item counts for the game's opponent group (D140), official games only. A kind with no source in a sport stays muted; 0 is shown only where the export is known to cover it. A file with no certain game is not counted, with a build warning.
  - **At the start:** where the pictures come from (T53's storage) and the rights to show them (T34, D27); the numbers alone need neither.
- **T63:** the owner asked for "events report and dashboard" (2026-12-25); that it means visitors' use and errors is our assumption: ask first. Takes Sentry's free tier and the uptime alert to Telegram (D25) and picks the tool; consent comes first.
- **T20:**
  - Merges the icon files, the song page's icons and the fold's plus / minus (T39). The owner picks: an icon library, or one registry of our own SVGs.
  - 22 component files draw their own `<svg>`; the same two chevrons are in `songs/banner.tsx` and `ui/tile-row.tsx`.
- **T52:** before launch or a second API client. The front end calls the address in one place (`lib/api/client.ts`). A strict Content-Security-Policy waits for the launch phase.
- **T13:** uses the shared card (`ui/game-card`); as its third user, `GAME_TITLE_LABEL` and `TITLE_LABEL` get one label helper. Filters in the URL; a cursor-paged endpoint; home / away has בית / חוץ / נייטרלי / רדיוס; technical results are a filter too. **404s (T18):** a sport check for `/<sport>/games`.
- **T40:** agreed 2026-12-23; the rights question stays out (T34); the card stays one link. The owner confirms at the start that no links is enough for version 1; each icon has a Hebrew name for screen readers.
  - First measure what exists in basketball and volleyball and where video is recorded; the task lists each sport's icons. A type that cannot be matched to its game reliably waits.
  - **Matching:** football tickets name no game: match by the exact date in the file name (2 dates on the whole wiki have two games); a date unreadable, or fitting no game or two, gives no icon and a build warning. Programme icons follow the real files, not the wiki's broken lookup.
  - The export is sized for the whole wiki (built in T57) and gives `Job` in `cargo/snapshot.py` an explicit kind (songs, T49, are its latest special case). Test rows go in the sample through `add_raw_file`, never in the fixture on disk (D111).
- **T53:** Cloudflare R2 on our own domain (D21, `stack.md`); the owner opens the account. Moves the song stills (about 1.6 MB), banner photos and CD cover (D130) out of `frontend/public/songs/`. Every picture address comes from `pictureUrl` (`lib/pictures.ts`, T50); long cache times, so a changed picture needs a new name; a re-runnable script uploads only what is missing. Tests and a local site must work without the storage. The rest of D21 stays out.
- **T34:** as T30's canvas: the coach's photo replaces the silhouette, the team photo sits beside the staff card (under it on phones); with no photo the page stays as today. On the whole wiki 66 of 103 coaches (8.8 MB) and 123 of 231 seasons (138 MB) have a photo, as originals, no licence or credit in the files checked.
- **T28:** the page name in `profiles.json` becomes the display name. 2 names appear in two sports on the whole wiki (`אורי כהן`, `נוימן`). A retired ID's `/players/<id>` answers 301 to the kept one, so the gate must know retired IDs (today: 404); a merged person needs one page with a section per sport (a page is per ID today, `features.md`; with one ID in two sports, `RecordStore.player()` shows only the last in `Sport` order). Two keys on one ID (D57) is built here: `IdRegistry` refuses it today, and it takes the highest ID in use plus one, so a retired ID must stay recorded or merging away the highest would hand it out again; write only through `output.write_registry` / `publish_registry` (D109).
- **Postgres:** `schema/` first follows D95's departures. The season and player rows still carry whole-sport lookups (`boxes`, `profiles`) and `song_index()` returns every song in memory: narrow them when the store is built. Who has a player page, the known seasons and the clubs with a page are worked out when the file store loads. **T09** turns the grey "כל העונות" into a link; records are official only; with the full data the menu links 4 of each sport's 53 to 103 seasons.
- **Coach page:** names link to it from the staff card and the game page (`TeamHeading`, `CoachesCard`); no export; needs a rule in `page-exists.ts` (T18). **Sports filter:** designed in the same task.
- **Competition and venue pages:** one page per group of names (D140); a rule in `page-exists.ts` (T18).
- **Site search:** a browser test for the header's search row on focus (T17's hand list).
- **T14:** today's season slug already fits all 231 season labels (T12); titles such as `משחק:…`, `עונת 1976/77`, `עונת 1937`, `עונת 1966/68`, `שיר:…` (some with a space after the colon, one song page with no prefix), normalised once (D45). Each song keeps its wiki page name and ID.

## Dropped by health reviews, to revisit

build problems as records (at sync); `data/` growing with every re-export (8 MB packed, T12); relaxing the no-`Date` rule; search-engine basics (launch phase); back-end naming polish, one breadcrumb type, per-page labels and `nav.ts` using `params.ts` (when next touched); subfolders in `components/game/` at a second user; one shared state for the contents list, folds and tabs; the 503 page's words in `labels.ts`; font-weight tokens; splitting `labels.ts` (still readable), or `validate.py` (when T57 adds a table); one label for the kind tabs of leaders and games (a few lines); one coaches and staff card (different content).
