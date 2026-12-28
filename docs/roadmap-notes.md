# Roadmap notes

Per open task of `roadmap.md`: what its row does not say (parked ones: `roadmap-parked.md`). Whole-wiki sizes and times: `data-pipeline.md`.

## Left from T56

- **The 503 under load, cause not proved:** on `next dev`, 1 of 10 requests to `/songs?kind=stands` failed. If it returns, read the gate's log line first; a task only if production shows it.

## Left from T102

- **The speed check failed once** on `/basketball/opponents/533` ("the network never got quiet"), then passed 8 reruns and 2 gates; cause not proved. If it returns, it is a real fault: make it a task.
- **Not tested:** Ctrl+C during `pnpm gate` or an API restart.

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
- **שייע גלזר:** the profile gives main position defence, with 208 goals.

## T101 One page per club

- **Why:** clubs are grouped only by the wiki's `CanonicalName`, which 222 of 262 basketball names lack (football 23, volleyball 9).
- **Candidates** (similar names, `SAME_CLUB` lines with two of our names): about 30 pairs in basketball, 15 to 25 real; about 5 in the others. `גליל עליון` (112 games) / `הפועל גליל עליון` (3).
- **The owner confirms every pair.** Different clubs: `הפועל גבע` / `הפועל גבת`, `הפועל גבעת חיים` / `הפועל גבעתיים`. Ask: the names of `קרית גת`, `אשקלון`, `קרית אתא`; `הפועל גבת` / `עמק יזרעאל`. Two names in one season prove nothing: the wiki mixes them.
- **How:** a list by sport beside `SAME_VENUE` (`tables/groups.py`), applied where `club_label` is called: a name takes the other name's label (it may have a `CanonicalName`). `SAME_CLUB` moves beside it; its lines keep one name, and the "met that season" rule can probably go (D188). Then `mp-data build`; no table may link two rows to one club.
- **Address:** a joined club's page is the group's lowest ID (`גליל עליון`: 33135 to 525); the old one may be a 404 before launch. The shown name is the latest game's (D140).

## T92 First and last games

- The wiki's profile has "אירועים בולטים": debut, first win, first goal, last game. Official games only; a current player has a latest game, not a last one.
- **First goal or basket** is left out when an earlier game he played has no recorded scorers (D152). Volleyball points are partial too: measure first, for the best scoring game as well.
- Not his full list of games (T13, T71). `PlayerRows` already holds his games, their box scores and what he did in each (`view.found`, D183: do not count again): new fields only. Room: player pages, 40 KB.

## T81 The season's story

- `docs/pages/season.md` is at its size limit: cut before adding.
- Basketball 2011/12 and 2024/25 have no story; football 2025/26 (35.3 KB, 4.7 of room) has a long one: the plan sets the opening's length, measuring that page first.
- **Where the text is:** about 51 of the 58 are football's, not fetched: `has_season_pages` (`cargo/config.py`) needs its own flag (football has no title prefix), the source has no `--only`; no new `Source` (T91). Basketball (3) and volleyball (4) are in `raw/cargo/season_pages/`. T80 reads the same text.
- **Parameter:** `סיכום העונה` in basketball, `סיכום עונה` in volleyball, empty on some pages; football's name is unchecked. Read the whole value: some have several lines. Pictures and file links are left out (D27); some stories are mostly those.

## T33 Home page

"On this day" covers all three sports; every item links to a page that exists. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day", which changes by itself at midnight Israel time (pages are drawn per view, D132). The endpoint takes the day from the caller (`israelToday()`, D116) in its **path**: an answer to a query is not kept. Plan for the API being down just after midnight (nothing kept yet), or home is the 503. Days with few games need a designed state (24 have under 5, none zero). The latest seasons (`/api/menu` has 4 per sport) matter more since T74: the menu links only the newest. **Ask the owner before drawing** a way to every season ("not yet" to T09, which it would absorb). `README.md` says there is no home page yet: change it.

- **First,** in `test_openapi_up_to_date.py`: `test_operation_ids_are_route_names` compares with the names of `router.routes` (as a sorted list, so a repeated name fails too), not a hand-kept list.
- **The day in tests:** the sample has 48 games, so most days are empty, and the server's day cannot be set today. `israelToday()` reads an optional environment variable that only the sample's dev loop sets, to a day the sample has games on; the empty and "few games" states are tested on the model. The speed limit of `/` is set again, with room for a full day.

## T45 Info bar

- Values are 15px, bold (T90): mockups start there. Nothing is built before the owner agrees every bar (2026-12-24): today's facts, what else the data gives, for which years.
- **Shown today:** `lib/season/hero.ts` (per sport, official games), `lib/game/hero.ts` (the same in all three), `lib/player/model.ts` (per sport; a goalkeeper has his own), `lib/opponent/model.ts` (follows the chosen name; basketball and volleyball show draws only if any).
- A goalkeeper's bar leaves out "בהרכב" and "רשתות נקיות" when no lineup says who started (D165).

## T110 Link preview and home-screen icon

- **Home screen:** the symbol of the tab icon (T70) is readable at that size. An apple icon needs an opaque background: the owner chooses its colour.
- **Link preview:** the owner chooses the picture.

## T55 Hovers and transitions

- 26 CSS files have hovers, each with its own effect and time (0.14 to 0.6 s). Show the options live in a mock-up; then times and curves become tokens and a rule in `conventions.md`. Reduced motion stays off, no hover on touch. T61's loader times (logo 2.4 s, grey shapes 1.6 s) are the owner's choice; only its 0.15 s fade-in may take a token.
- **Buttons** start from `ui/pill`'s tones: only `tint` (the titles cards, turns yellow) and `navy` (the players list's "more", a yellow edge) have a hover. Ask for one side padding too: 24px, but 16px in some places.
- **The open most-titled list has no sign that it scrolls** (leaders cards have one): the owner was asked, no answer yet.
- The tabs' one "selected" look is T114's.
- The text-button style is written twice (`ui/show-all`, `.retry` in `ui/full-list`): make it one. The notes' "pop" is written three times (`note-ref`, `page-notes`, `toast`): one too.

## T58 Opponents list

- Rows are the clubs that have a page (`club_index`, `api/opponent.py`; 286 in football): not friendlies-only, not `לא ידוע`. The endpoint gives every name and `official_record`, counted at the API's start; turns on the breadcrumb's "יריבות". **Not in the menu** (the wiki's has no such item, D157): the plan settles the way in (the opponent page's breadcrumb is one). **Address:** one page with `?sport=`, as `/players` (T44), or `/<sport>/opponents`, which needs a sport check in `page-exists.ts` (T18).
- **After T101**, which joins the clubs that have two pages. Only 40 of 262 basketball teams have a country: no sort by country there unless filled.
- **Second user of T44's list, so move to `ui/`, never copy:** the row table (`players/list-view`: a table, two lines a row on a phone) and, with `?sport=`, the branch row of `players-page.tsx`. Third user of the search box: share `filter-box` (its CSS, the search field and the labelled lists) with the songs. An `error.tsx` of its own in a route group.

## T108 A shorter trophy cabinet on phones

- The owner's request (T93, 2026-12-28): the players' block stays under the shelves, so the shelves must get shorter.
- **Asked again 2026-12-28:** every competition must get smaller, basketball is "super long".
- Ideas to draw: each shelf shows its newest rows and "הצג הכל" (`ui/show-all`); shelves that fold; a shelf that slides sideways. A cup of every title stays reachable, and the page works without scripts.

## T117 Every full-width section folds

- The owner's request (2026-12-28); today it is by history, not by a rule. It becomes a line in `conventions.md`. **Fold today:** all of the season page but its notes, and the player page's "מהיציע והאלבום".
- **Do not, alone in their row:** the notes list (every page), the career, the opponent's collectibles, "שיאנים" and "כל המשחקים", the game page's lineups, statistics, timeline and coaches, the titles portal's two, the song shelves. **Side by side from 48rem:** the opponent's "מאזן" and "משחקים לזכור", the song page's columns.
- **Ask the owner:** (1) on phones the pairs stand alone: fold there only? (2) A page's one main list (the players portal's tabs, a trophy cabinet): recommended no.
- `SectionCard` takes `fold` already. Traps: a way to a note (Enter on a number, T115, a `#note-` link) opens a closed list, as `note-back.tsx` does the other way; a legend and an action share the bar with the sign (`career-section`, the shelves' arrows); paper prints closed sections.

## T118 Long lists come in pieces

- The owner's request (2026-12-28), for every list that scrolls in its section: the most titled players (566 in football), the leaders cards (492 at most) and T116's games; do T116 with it. One shared way in `ui/full-list`, today "everyone at once"; the API answers take a start and a count (in the path, an answer to a query is not kept).
- **Measured:** the longest full leaders list is 7.5 KB gzipped. Pieces save little there, so measure each list first and set the piece's size; a ranked list needs the right place on its first row (ties). Traps: Back restores the rows and the place; a failed piece keeps the rest; print, a keyboard and a screen reader reach the end.

## T119 A contents list by rule

- The owner's request (2026-12-28). The block is `ui/page-toc`, on season and opponent pages today. **Counted 2026-12-28:** songs have up to 4 ("מילים", "ביצועים", "על השיר", then "הערות" or an extra), the songs portal 6 shelves; game, player and titles pages, the cabinets and the players portal 3 or fewer.
- **Ask the owner:** does "הערות" count (without it most songs are at 3)? Do the cabinets' shelves count (each competition is a title there, 7 in basketball)? The titles of banner slides do not. Song columns stand side by side on the desktop: `markedEntry` marks the first of a pair. The margin's notes then go under the lines (`below`).

## T120 Wide tables on phones

- The owner's request (2026-12-28): a talk first, not a build. Start with the player's career (11 number columns in football, about 4 on a phone's screen), then list every table with `ui/data-table`'s `hint` or `minWidth`: the boxscores, the opponent's games, the season tables.
- Bring to the talk, for each table: a phone picture, its columns in the order a reader needs them, and a choice of drop on phones, put in the row's opening (a season, a competition), or keep the scroll. A column dropped on a phone stays reachable on the page.

## T112 Trophy pages in a light look

- The owner's request (2026-12-28): "it looks weird now, since all the site is bright and those pages are dark".
- "שיאני התארים" is the same dark block on the players portal, dark there by the owner's choice (D193): ask if it turns light too. The silver cups fade on white, so they need a ground or an edge (the legend gives each a dark tile). Colours are roles (`--color-cabinet-*`, `--color-shelf-*`), so most of it is one file.
- Draw it with T108 in mind: same pages, so one set of mockups may settle both.

## T113 Doubles and three-title seasons

- The owner's request (2026-12-28). The wiki's rules: "דאבלים (N)", "אליפות וגביע המדינה באותה עונה"; "שלושה תארים ויותר בעונה", each season with its number and the titles' names. A season may stand in both.
- **Measured 2026-12-28 on `/api/titles`, equal to the wiki season by season:** doubles football 7, basketball 37, volleyball 9; three or more: football 3, basketball 9 (four at most), volleyball 2. So "three or more", not "more than three", which leaves football and volleyball empty.
- Group by the title's `label`, not its page: football's page 1966/68 holds a league title and the cup of 1966/67, and the wiki counts no double there. Promotions do not count (D174). 37 seasons are long on a phone: draw it with T108 and T112, same pages.
- The wiki has two more lists there: top players (ours is T93) and top coaches (רלף קליין 22 in basketball), not asked for.

## T114 Photo tiles and one look for tabs

- The owner's request (2026-12-28). Drawings and the scripts that made them, on the real pages: `docs/tasks/T114-drawings/` (not in git).
- **Ask first:** "כל השחקנים" A (no photo) or B (photo or silhouette, recommended); every tab of the site or only some (every one recommended); the yes to download.
- **Photos:** 49 of the 56 current players have one on the wiki (football 27 of 27, basketball 16 of 16, volleyball 6 of 13) and we hold 2. The other 47 are about 25 MB of originals, about 1 MB as the small WebP of T86, in the repo until T53. A silhouette for the rest (the season's staff card has one). In the big list nearly all stay silhouettes until T87.
- **Squad tile:** photo at the start, the number as the season card's badge (`season/player-card`). On phones age and height must not wrap.
- **List tile:** name, position, years, games, goals or points; one a row on phones (the years do not fit two). Keep the links, `player-<id>` focus, "עוד שחקנים" and the page's size limit.
- **Tabs:** `ui/tab-strip` is now the shared piece of the portal's look (the players portal's tabs; the player's career, `Tabs` look "strip"). Still to move: the `pills` and `bar` looks of `ui/tabs`.
- T58 plans to share the list's table: it takes the tile instead.

## Dropped by health reviews, to revisit

build problems as records (at sync); a season page by competition (T21, owner); `data/` growing with every re-export (8 MB packed, T12); relaxing the no-`Date` rule; search-engine basics (launch phase); back-end naming polish, one breadcrumb type, per-page labels and `nav.ts` using `params.ts` (when next touched); subfolders in `components/game/` at a second user; one shared state for the contents list, folds and tabs; the 503 page's words in `labels.ts`; splitting `labels.ts` (still readable); Back onto a `#` entry: one typed by hand shows the wrong page, and from another page it lands at the target, not at the reader's place (T59); a refresh while offline (needs a service worker, T61); one retry helper for `page-wait` and `list-wait` at a third user (T66); the scroll hint, twice in CSS, at a third user; the heroes' same rows, with the coach or competition page; `DataTable`'s ten options, at the next one; `value_of` (`domain/leaders.py`) gives goals for a football list it does not know: name `goals` and raise on the rest, when a football list is added (T99); the dark cabinet frame, twice in CSS (`cabinet-page.module.css`, `titled-players.module.css`), at a third user (T33 or T108 may be it).
