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

## T98 Update `README.md`

- Owner, 2026-12-27. Today it names only `CLAUDE.md` and the agents: no `frontend/`, `backend/`, `data/`, nor how to start (`pnpm dev`). Point to the docs, never copy them (`architecture.md`, `docs/README.md`).

## T101 One page per club

- **Why:** clubs are grouped only by the wiki's `CanonicalName`, which 222 of 262 basketball names lack (football 23, volleyball 9).
- **Candidates** (similar names, `SAME_CLUB` lines with two of our names): about 30 pairs in basketball, 15 to 25 real; about 5 in the others. `גליל עליון` (112 games) / `הפועל גליל עליון` (3).
- **The owner confirms every pair.** Different clubs: `הפועל גבע` / `הפועל גבת`, `הפועל גבעת חיים` / `הפועל גבעתיים`. Ask: the names of `קרית גת`, `אשקלון`, `קרית אתא`; `הפועל גבת` / `עמק יזרעאל`. Two names in one season prove nothing: the wiki mixes them.
- **How:** a list by sport beside `SAME_VENUE` (`tables/groups.py`), applied where `club_label` is called: a name takes the other name's label (it may have a `CanonicalName`). `SAME_CLUB` moves beside it; its lines keep one name, and the "met that season" rule can probably go (D188). Then `mp-data build`; no table may link two rows to one club.
- **Address:** a joined club's page is the group's lowest ID (`גליל עליון`: 33135 to 525); the old one may be a 404 before launch. The shown name is the latest game's (D140).

## T93 Most titled players

- **One number:** as on his player page, every official title of a season he took part in (`api/player.py`). Move that rule to one place; count in `sport_sums` (`api/players.py`; `PlayerSums.seasons` already holds each player's seasons); who took part in a season comes from `found` (D183).
- **Promotions** count on the player page but not in the cabinet (D151, D174): one rule, or a line to explain.
- **Ask the owner:** is one game in the season enough?
- **Measure first:** title seasons with no lineups undercount early players.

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

"On this day" covers all three sports; every item links to a page that exists. No sync yet (D51), so "last games" go stale: show their dates and lead with "on this day", which changes by itself at midnight Israel time (pages are drawn per view, D132). The endpoint takes the day from the caller (`israelToday()`, D116) in its **path**: an answer to a query is not kept. Plan for the API being down just after midnight (nothing kept yet), or home is the 503. Days with few games need a designed state (24 have under 5, none zero). The latest seasons (`/api/menu` has 4 per sport) matter more since T74: the menu links only the newest. **Ask the owner before drawing** a way to every season ("not yet" to T09, which it would absorb).

## T45 Info bar

- Values are 15px, bold (T90): mockups start there. Nothing is built before the owner agrees every bar (2026-12-24): today's facts, what else the data gives, for which years.
- **Shown today:** `lib/season/hero.ts` (per sport, official games), `lib/game/hero.ts` (the same in all three), `lib/player/model.ts` (per sport; a goalkeeper has his own), `lib/opponent/model.ts` (follows the chosen name; basketball and volleyball show draws only if any).
- A goalkeeper's bar leaves out "בהרכב" and "רשתות נקיות" when no lineup says who started (D165).

## T70 Tab icon

The full logo is unreadable at tab size: show the owner its star (needs a third place in D78) or a yellow "מ" on blue. Then drop the favicon exceptions of `e2e/sound.ts` and `page-check.mjs`.

## T106 Cheaper browser tests on GitHub

- Health review, 2026-12-28: D126 allows 3 minutes a job, the last run took 6:00 and 4:31. About 205 billed minutes a day on 26 and 27 December, some 80% of them `e2e` and `e2e-windows` (Windows counts double). The repository is private, so minutes count; the account's plan and use are unchecked: **ask the owner to look first**.
- `e2e-windows.yml` starts on all of `frontend/scripts/**`. Try more than 4 local workers too (`playwright.config.ts`): the browser tests are half of the gate.

## T55 Hovers and transitions

- 26 CSS files have hovers, each with its own effect and time (0.14 to 0.6 s). Show the options live in a mock-up; then times and curves become tokens and a rule in `conventions.md`. Reduced motion stays off, no hover on touch. T61's loader times (logo 2.4 s, grey shapes 1.6 s) are the owner's choice; only its 0.15 s fade-in may take a token.
- **Buttons** start from `ui/pill`'s tones: only `tint` (the titles cards, turns yellow) and `navy` (the other cabinets, a yellow edge) have a hover. Ask for one side padding too: 24px, but 16px on the titles stage and the cabinet links.
- **An open leaders card has no sign that it scrolls** where scrollbars are hidden (phone, Mac): show the owner live a soft shadow at the bottom edge, gone at the end of the list, against no sign; his choice.
- **One "selected" look:** the yellow line under a chosen tab is written twice (`players/leaders-view`, `players/players-page`), and `ui/tabs` has two other looks: settle them with the hovers.
- The text-button style is written twice (`ui/show-all`, `.retry` in `leader-card.module.css`): make it one. The notes' "pop" is written three times (`note-ref`, `page-notes`, `toast`): one too.

## T58 Opponents list

- Rows are the clubs that have a page (`club_index`, `api/opponent.py`; 286 in football): not friendlies-only, not `לא ידוע`. The endpoint gives every name and `official_record`, counted at the API's start; turns on the breadcrumb's "יריבות". **Not in the menu** (the wiki's has no such item, D157): the plan settles the way in (the opponent page's breadcrumb is one). **Address:** one page with `?sport=`, as `/players` (T44), or `/<sport>/opponents`, which needs a sport check in `page-exists.ts` (T18).
- **After T101**, which joins the clubs that have two pages. Only 40 of 262 basketball teams have a country: no sort by country there unless filled.
- **Second user of T44's list, so move to `ui/`, never copy:** the row table (`players/list-view`: a table, two lines a row on a phone) and, with `?sport=`, the branch row of `players-page.tsx`. Third user of the search box: share `filter-box` (its CSS, the search field and the labelled lists) with the songs. An `error.tsx` of its own in a route group.

## Dropped by health reviews, to revisit

build problems as records (at sync); a season page by competition (T21, owner); `data/` growing with every re-export (8 MB packed, T12); relaxing the no-`Date` rule; search-engine basics (launch phase); back-end naming polish, one breadcrumb type, per-page labels and `nav.ts` using `params.ts` (when next touched); subfolders in `components/game/` at a second user; one shared state for the contents list, folds and tabs; the 503 page's words in `labels.ts`; splitting `labels.ts` (still readable); Back onto a `#` entry: one typed by hand shows the wrong page, and from another page it lands at the target, not at the reader's place (T59); a refresh while offline (needs a service worker, T61); one retry helper for `page-wait` and `list-wait` at a third user (T66); the scroll hint, twice in CSS, at a third user; the heroes' same rows, with the coach or competition page; `DataTable`'s ten options, at the next one; `value_of` (`domain/leaders.py`) gives goals for a football list it does not know: name `goals` and raise on the rest, when a football list is added (T99).
