# Roadmap notes

Per task of `roadmap.md`: measured numbers, the owner's answers, dependencies; what its row says is not repeated. Whole-wiki sizes and times: `data-pipeline.md`.

## Left from T56

- **The 503 under load, cause not proved:** on `next dev`, 1 of 10 requests to `/songs?kind=stands` failed. If it returns, read the gate's log line first; a task only if seen on a production build.

## T32 The whole wiki

The owner answers four questions at the start, each with our suggestion:

1. **Volleyball's four competitions** with no row on the wiki (`ליגה א`, `ליגה ב`, `ליגה ארצית`, `מגן ההתאחדות`: 7 title entries, 1 game; the wiki is not edited, D100). Suggestion: not official, so out of `SHELF_ORDER` too; as official leagues, second-tier wins would show as "אליפות", with two false doubles. First settle whether `ליגה ארצית` is the lookup's `הליגה הארצית`.
2. **Football's `ליגת החירום`**, three games of 1948 (72518 to 72520): official or not is the owner's decision.
3. **Two shares of known numbers.** 80% to name a season's top scorer (T30) or leader (T42): under it are 13 old football seasons and at least six volleyball ones. Half to show a player's own total, as now (`MIN_SHARE_RECORDED`, D115): 80% there would hide some of Sharp's career totals, recorded in 78-90% of his games.
4. **Old football players** show 0 where the wiki may only lack the number (12871, 1929 to 1933). Suggestion: goals "–" for a season with too few known scorers, `*` on a total with such gaps; assists and cards "–" before a first season the owner picks.

- **The nine committed seasons:** save every season's and game's API answer before and compare after (as T29 did); explain every difference. The committed `ids.json` keeps every ID. A changed club name in "לפי יריבה" can be right (`group_name` follows the latest game, D140); `opponent.id` must not change.
- **Small check to add:** `validate_groups` refuses a `group_name` that is no name in its group, with one test.
- **Data:** a warning for shirt numbers above 99 (T29 drops them); 10 old volleyball seasons have hand-written squad lists (`סגל=`). A cup played twice in a season shows its year (`edition`); `title-shelf.tsx` keys cards by competition name, so 1966/68's two `גביע המדינה` need another key.
- **Export:** fresh, with T35's `title_games` and T49's `songs` files (about 15 requests); `data/chords/` (none yet) is hand-written: carry it over, never overwrite it. New songs may come with it: run `song-stills.mjs` after the export and look at the repeats it lists (D136). T57 later adds its own files and only those are fetched. Hand the owner the title-gaps list (74 won titles with no marked game, 3 marked with no won title); it does not block.
- **Tests (D111):** only `test_real_data.py` and `test_static_up_to_date.py` read the committed data; the full rebuild test runs in CI only. Measure both again (34 s and about 60 s, before T29). Not invariants (true on the slice only): seasons in date order (9 overlaps), an awarded game has no boxscore (8 do), coaches' games equal the record (95 seasons differ), players' points within the record.
- **Checks:** by hand with `page-check` on the committed data (the browser tests run on the sample and do not move): Zahavi 12974, Sharp 12037, Sokolov 969 at 390 and 1280 (by wiki page, never by ID); a goalkeeper, a player with no profile, one with no titles, one with one game; a few player songs and the 10 songs with a premiere game, whose links turn on by themselves (D128); the 14 title badges, none in football 2021/22 and volleyball 1976/77; 1937/38, the 1930s; new cases: a game with unknown home / away, 1966/68's repeated cup; and the page weight budget (T17): `--max-kb=25` on Sharp's player page, `--max-kb=21` on a season page, and measure the largest club's opponent page (246 games, sent as data and as HTML; page the table only if too heavy); a CI guard would cost a second build. **Kept answers (T18):** measure the web server's memory with the whole wiki (estimate: 105 MB of answers; `CAP_BYTES` is 64 MB). CI's `mp-data check` and the up-to-date test keep working (D86). GitHub reads only the first 3,000 changed files of a push: run a skipped workflow by hand (D123).
- **Docs:** `data-pipeline.md` has 16 bytes left under its limit: cut its "The first slice" section, which this task ends.

## T59 Small fixes from the health review

- **Plain `#` links and Back** (read in the code, not reproduced; T19's review met it: a `#` link, another page, Back: the wrong page stays): the skip link (`app/layout.tsx`, every page) and the song page's (`about-section.tsx`, `runs.tsx`, `words-section.tsx`). First a failing browser test for each; if it passes, no fix.
- **Song links: not simply `jumpTo`** (`ui/jump.ts`): it adds no history entry, so Back would no longer return from a note to the line. The "↩" covers only some line notes; check sources too. **The skip link must work before scripts load.**
- `warnings` in `teams.collect`: a caller that leaves it out loses the warning about disagreeing club groups.
- `reducedMotion()`: keep `ui/jump.ts`'s, drop `songs/banner.tsx`'s.

## T45 Info bar

The owner's request, 2026-12-24: nothing is built before the owner agrees every bar. Per bar: today's facts, what else the data gives and for which years, then the owner picks. An unknown fact drops out of the bar. Shown today:

- **Season** (official games; `lib/season/hero.ts`): football ניצחונות (%), תיקו, הפסדים, שערים, רשתות נקיות; basketball ניצחונות (%), הפסדים, נקודות למשחק, הפרש למשחק; volleyball ניצחונות (%), הפסדים, מערכות, יחס מערכות.
- **Game** (`lib/game/hero.ts`), the same in all three: תאריך, שעה, מגרש, קהל, סוג משחק.
- **Player** (`lib/player/model.ts`): football שערים, שערים למשחק, בישולים, ניצחונות, תארים (a goalkeeper: רשתות נקיות, בהרכב, בישולים, ניצחונות, תארים); basketball נקודות, נקודות למשחק, אסיסטים, ניצחונות, תארים; volleyball נקודות, נקודות למשחק, שיא במשחק, ניצחונות, תארים.
- **Opponent** (`lib/opponent/model.ts`; follows the chosen name): ניצחונות, תיקו (basketball and volleyball: only when the club has a draw), הפסדים, שערים (basketball נקודות, volleyball מערכות), אחוז ניצחונות.

## T55 Hovers and transitions

- Asked for by the owner, 2026-12-25. 14 CSS files have hovers (recount at the start), each with its own choice (underline, brightness, a 1.2 growth, nothing) and times from 0.14 to 0.6 s. List every clickable thing (links, cards, chips, arrows, tabs, folds, menus, buttons) with its hover, press, focus and open / close; show the options live in a mock-up; then a few tokens (time, curve) and a rule in `conventions.md`. Reduced motion stays off, touch has no hover.

## T54 Richer tiles

- The owner asked for it on 2026-12-25: today's tile (`ui/song-card`: picture, badges, name, one line) fits songs, not the other portals. `ui/tile-row` already takes any tile, so only the tile changes. First list what each portal must show on one, so the variants come from real needs; no opponent symbols (D78).
- **The tile takes plain data** and each page maps its own: today `ui/song-card.tsx` reads `lib/songs/card.ts`, which reads `lib/song/model.ts`, so a shared block depends on two pages' folders.

## T44 Players list

- Each row shows his seasons, games and goals / points; the page turns on the menu's "שחקנים" and the player page's breadcrumb; no export. An unknown sport is a 404 only with a sport check for `/<sport>/players` in `page-exists.ts` (T18); nothing in `/api/pages`.
- Measured on the whole wiki: 803 football, 416 basketball and 268 volleyball players; the whole football list is 162 KB of JSON, so a page shows about 50. Counting every player takes about 4 s for the three sports: once at the API's start, never per request.
- **Filters as in T50** (D135, D137): the API answers a sport's whole list, the web server filters it from the address (`?q=…&position=…&decade=…&sort=…&show=100`). The box logic of `songs/filter-box.tsx` (typing delay, quick presses, Back) moves to a hook both boxes share. Search covers foreign names too (742 players have one).
- **For the mockups:** "ללא עמדה" is 107 football, 60 basketball, 76 volleyball players; goalkeepers have clean sheets and need a place when sorted by goals; volleyball points are often partial (`*`); old football goals follow T32's answer; a decade means he played in it; the default order must not open with the 162 players of one game.

## T58 Opponents list

- Rows are the clubs that have a page (`club_index`, `api/opponent.py`): not friendlies-only, not `לא ידוע`. 286 football clubs on the whole wiki. One new endpoint with every name and `official_record`, counted once at the API's start; filtered as T44. `/<sport>/opponents` needs a sport check in `page-exists.ts` (T18).

## T33 Home page

Shows Maccabi's games on this date in all three sports; every item links to a page that exists; `/` is only a heading today. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day". That changes at midnight Israel time by itself, as pages are drawn per view (D132). The endpoint takes the day from the caller (`israelToday()`, D116) in its **path**: an answer to a query is not kept. With the API down just after midnight nothing is kept for the new day: plan for it, or home is the 503. The latest seasons: `/api/menu` has 4 per sport. Days with few games need a designed state (24 have under 5, none zero). One mockup includes a way to every season; if picked, T09 is absorbed.

## T51 Songs on the player and season pages

- **Shown today**, on the nine seasons: 40 of the 251 player songs, on 38 players' pages (at most 3 each); 12 season songs (football 2021/22 has 6 and 1976/77 one, basketball 2011/12 has 5). The rest appear by themselves after T32, up to 24 in a season (football 2007/08).
- The API already matches songs to players and seasons at its start (`SongIndex`, `api/song.py`): a lookup by season, one field in each of the two answers, one shared block of T50's song card, as T54 leaves it. A name two people of one sport share gets no link, as on the song page.
- Page files never import each other (D134), so `season.py` and `player.py` cannot import `song.py`: the songs arrive in `SeasonRows` and `PlayerRows`, and the shared row builder goes in `assemble.py` or its own file, like `squad.py`.
- **Product manager, at the start:** are a season's songs (up to 24) a row of cards (`ui/tile-row`) or a compact list? Does a season also show its title songs (the win season, `עונת זכיה`)? Where does the block sit on the season page, and does it get an entry in the contents list?

## T57 Collectible items tiles

- The owner asked for it on 2026-12-25. T19 built the four tiles muted, with a place for the number; this task turns them on and shows the items behind each; the owner first agrees how they open.
- **Cargo:** `Football_Game_Posters`, `Basketball_Game_Posters`, `Basketball_Game_Tickets`, `Basketball_Game_Scarfs`, `Volleyball_Game_Posters` have `fileName, gamePage`; `Scarves` has a `Game` field. No table was seen for football tickets or programmes: T40's note (Parked) covers matching those by date. Measure first how many items each sport has and how many find their game.
- **Builds the export of items per game that T40 uses:** cover every kind T40 needs (its note, Parked), so the wiki is fetched once.
- An item counts for the game's opponent group (D140), official games only. A kind with no source in a sport stays muted; 0 is shown only where the export is known to cover it. A file with no certain game is not counted, with a build warning.
- **At the start:** where the pictures come from (T53's storage) and the rights to show them (T34, D27); the numbers alone need neither.

## Parked

- **T42:**
  - Lists: football appearances, goals, assists, cards; basketball points, rebounds, assists; volleyball points; names link to the player pages; it adds to the API, no new export. The per-player tallies exist (`domain/appearances.py`, `Totals`); the wiki splits these lists by ליגה / גביע / בינלאומי.
  - **Game pages count a basketball stat as known from one stray value** (rebounds in 1980/81: 28 games with one player each). Use the rule of `appearances.py` there too: recorded when 2 or more Maccabi lines have a non-zero value (D115).
  - **"Known" is one server rule:** the wiki stores an unrecorded basketball number as 0 (D96), so a list needs a minimum share of games with numbers (T32's answer). At 80%: basketball points 54 of 75 seasons, rebounds and assists 34; volleyball points 12 of 52, and not 2022/23 (71%).
  - Football assists and cards cannot be proved complete: a note or a first season; assists are thin before the 1950s, Maccabi has no yellow cards before the 1970s. The mockups show what the lists add to the squad cards, else only the first five, and settle yellow and red cards together or apart.
  - **A folding white card needs its own fold colours:** the fold's colours fit only the blue bar (T27).
  - Partial lineups carry "לפי ההרכבים הידועים". Its own contents entry (a third part in `seasonToc`, one more line in a 600px-high window); it folds like T39's sections.
- **T20:**
  - Merges the icon files, the song page's icons and the fold's plus / minus (T39). The owner picks from a picture: an icon library, or one registry of our own SVGs.
  - 22 component files draw their own `<svg>`; the same two chevrons are in `songs/banner.tsx` and `ui/tile-row.tsx`.
- **T52:**
  - Do it before launch or a second API client. The front end calls the address in one place (`lib/api/client.ts`); the rest is tests, `e2e/`, `api.md` and the generated types.
  - A strict Content-Security-Policy waits for the launch phase.
- **T13:** uses the shared card (`ui/game-card`); as its third user, `GAME_TITLE_LABEL` and `TITLE_LABEL` get one label helper. Filters in the URL, replacing the wiki's game-search form and categories; a cursor-paged endpoint; home / away has בית / חוץ / נייטרלי / רדיוס; technical results are a filter too. **404s (T18):** a sport check for `/<sport>/games`.
- **T40:** agreed 2026-12-23; the rights question stays out (T34); the card stays one link. Version 1 only says what exists, with no links (the owner confirms at the start that this is enough); each icon has a Hebrew name for screen readers.
  - First measure what exists in basketball and volleyball and where video is recorded; the task lists each sport's icons. A type that cannot be matched to its game reliably waits.
  - **Matching:** football tickets name no game, so match by the exact date in the file name (2 dates on the whole wiki have two games); an unreadable date, or one that fits no game or two, gives no icon and a build warning. Programme icons follow the real files, not the wiki's broken lookup.
  - The export is sized for the whole wiki (built in T57; after T32 it fetches only its own files) and gives `Job` in `cargo/snapshot.py` an explicit kind (songs, T49, are its latest special case). Test rows go in the sample through `add_raw_file`, never in the fixture on disk (D111).
- **T53:** the owner asked for it on 2026-12-25. Cloudflare R2 on our own domain (D21, `stack.md`); the owner opens the account. Moves the song stills (about 1.6 MB), the three banner photos and the CD cover (D130) out of `frontend/public/songs/`. The site takes every picture address from `pictureUrl` (`lib/pictures.ts`, T50), so no component changes; files get long cache times, so a changed picture needs a new name; uploads are a re-runnable script that sends only what is missing. Tests and a local site must work without the storage. The rest of D21 (many widths, the wiki's 18k files) stays out.
- **T34:** as T30's canvas: the coach's photo replaces the silhouette, the team photo sits beside the staff card (under it on phones); with no photo the page stays as today; later photos follow the same answer. On the whole wiki 66 of 103 coaches (8.8 MB) and 123 of 231 seasons (138 MB) have a photo, as originals, no licence or credit in the files checked. Needs T53 for the storage; the rights are settled here.
- **T28:** the page name in `profiles.json` becomes the display name. 2 names appear in two sports on the whole wiki (`אורי כהן`, `נוימן`). A retired ID's `/players/<id>` answers 301 to the kept one, so the gate must know retired IDs (today: 404, not being in `/api/pages`); a merged person needs one page with a section per sport (a page is per ID today, `features.md`; with one ID in two sports, `RecordStore.player()` shows only the last in `Sport` order). Two keys on one ID (D57) is built here: `IdRegistry` refuses it today, and it takes the highest ID in use plus one, so a retired ID must stay recorded or merging away the highest would hand it out again; write only through `output.write_registry` / `publish_registry` (D109).
- **Postgres:** `schema/` first follows D95's departures. The season and player rows still carry whole-sport lookups (`boxes`, `profiles`) and `song_index()` returns every song in memory: narrow them when the store is built. **T09** turns the grey "כל העונות" into a link; records are official only; with the full data the menu links 4 of each sport's 53 to 103 seasons.
- **Coach page:** the staff card's names link to it; no export; with its own address it needs a rule in `page-exists.ts` (T18). **Sports filter:** designed in the same task.
- **Site search:** a browser test for the header's search row on focus (T17's hand list).
- **T14:** today's season slug already fits all 231 season labels (T12); titles such as `משחק:…`, `עונת 1976/77`, `עונת 1937`, `עונת 1966/68`, `שיר:…` (some with a space after the colon, one song page with no prefix), normalised once (D45). Each song keeps its wiki page name and ID.

## Left from the 2026-12 code review (deleted; in git history)

No task: `data/` grows with every re-export (176 MB on disk, 8 MB packed for the whole wiki, T12).
