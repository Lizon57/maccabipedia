# Roadmap

Always 10 open tasks. The user picks one; its owner runs it (`CLAUDE.md`). A task's notes (measured facts, owner's answers) are in `roadmap-notes.md`: read them when it is picked. When a task is picked its notes section moves into the task file, and `/task-finish` deletes it from `roadmap-notes.md`. A finished task moves to **Done** (the last 10 stay); `/task-finish` refills and re-ranks.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day or less) / M (a few days) / L (a week+).
- **Parked:** candidates outside the 10, in order; the first come back at the next refill.
- **Health review** every 3 finished tasks. Last: T17, 2026-12-24; 2 of 3 finished since (T49, T46).
  - Dropped, to revisit: build problems as records (at sync); relaxing the no-`Date` rule; search-engine basics and a staging deployment (launch phase); the Cargo retry policy, back-end naming polish, one breadcrumb type, per-page labels and `nav.ts` using `params.ts` (when next touched); subfolders in `components/game/` at a second user; one shared state for the contents list, folds and tabs; the 503 page's words in `labels.ts`.
  - Dropped: T21, season page by competition (owner, 2026-12-22; T31 replaced it).
  - Open owner decision: O3, is the API public (if not, block the `/api/*` rewrite in production).

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T32 | **The whole wiki goes in.** The full export, static JSON and ID registry committed (D55, D101), so player pages show whole careers. The owner said yes on 2026-12-24; it starts with the owner's four answers (notes). | tech | should | L | open |
| 2 | T50 | **Songs portal (פורטל השירים)** at `/songs`: all 482 songs, found by name and filtered by sport, kind, season and organisation, each linking to its page; mockups first. It turns on the menu's "שירים" and the song page's breadcrumb and "עוד N שירים של הארגון"; one new list endpoint, no T32, no export. | product | should | M | open |
| 3 | T45 | **What the header info bar shows (פס הנתונים).** Decide with the owner which facts the dark bar shows on each of the nine pages (season, game, player, per sport) and in what order, then build it. | product | should | S | open |
| 4 | T48 | **Fixes from the browser tests.** The football timeline's event buttons say their visible text first (WCAG 2.5.3) and a printed player page shows its closed seasons; the test sample grows so the checks T17 could not run get tests (notes). | tech | should | S | open |
| 5 | T51 | **Songs on the player and season pages (שירים).** The player page lists the player's songs and the season page the songs first sung that season, each a link; no songs, no block. No export; best after T32, as few songs show before it. | product | should | S | open |
| 6 | T18 | **Page caching and full-HTML 404s.** Pages cached until the data changes (`data_version` as key, the API's `ETag`), so they stay up while the API restarts; the menu gets one small answer, not three season lists. No `connection()` in the root layout, which also gives a Hebrew 404 without JavaScript. | tech | should | M | open |
| 7 | T44 | **Players list (כל השחקנים)** at `/<sport>/players`: every player of the sport, found by name, sorted, filtered by position or decade, linking to his page; mockups first. Needs T32 and one new API endpoint. | product | should | M | open |
| 8 | T33 | **Home page (דף הבית)** at `/`: three mockups on real data for the owner to pick from, with "היום לפני…", the latest seasons and the last games per sport. Needs T32 and one new API endpoint. | product | should | M | open |
| 9 | T42 | **Season leaders (שיאני העונה).** Top-player lists on the season page, official games only, each showing the first few and opening to all; a list shows only when its numbers are known. Needs T32's answer on known numbers; mockups first. | product | should | M | open |
| 10 | T11 | **Clubs, competitions and venues across renames.** Identity by the wiki's page ID with a name-aliases file, so "games against a club" spans all its names; the registry can point two keys at one ID (D36). Needed before T19, T28 and any address with a club or competition ID. | tech | should | M | open |

## Parked

Owner, need, effort.

1. **T27 Design-system pass** (tech, should, M): px sizes, bare `z-index` numbers and the blocks still drawn more than once (trophy disc, screen-reader-only style) move to tokens and shared pieces, with a test that stops new literals; nothing the reader sees changes (notes).
2. **T40 Media icons on the match cards (אייקוני מדיה)** (product, should, M): an icon per kind of media the wiki has of the game (ticket, newspapers, photos, video, programme); version 1 has no links. Needs its own export.
3. **T19 Opponent page (עמוד יריב)** (product, should, M) at `/<sport>/opponents/<id>`: head-to-head overall, by competition and home / away, every game as T31's cards, across all the club's names; opponent names link to it. Needs T11, T32 and one endpoint.
4. **T13 Game search (חיפוש משחקים)** (product, should, M): `/<sport>/games` as T31's cards, filtered by season, competition, opponent, home / away and result, with a count and a record. Needs T11, T32, a paged endpoint.
5. **Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; needs T32; the owner first decides one page or two for a player-coach.
6. **T34 Coach and team photos** (product, should, M): coaches' and team photos on the season page; first settles where they are stored, and the rights (D21, D27).
7. **T28 People: names, renames and the cross-sport merge** (tech, should, S): a person's several names join by wiki page, a person in two sports gets one ID (D36); needs T11.
8. **T41 Page assembly out of the store** (tech, nice, S): season and game answers built beside `api/player.py` from the store's rows, the API's answers unchanged; do it before a second store.
9. **Postgres store** (tech, should, L): a `PostgresStore` along `docs/schema/` passing the store contract tests (D65); waits until something needs it (D101).
10. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
11. **T20 Icons (סמלים)** (product, should, S): an icon library or one registry of our own SVGs, after T27; its first use is the game page's facts strip.
12. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/T06-site-shell.md`).
13. **Sports filter** (product, nice, M): the header chips become toggle buttons kept in the browser, shaping the menus.
14. **Site search** (product, should, L): turns on the header search, once players and opponents have pages.
15. **Shell emphasis font** (product, nice, S): an emphasis font for the header and menu, the owner's choice (D73).
16. **T09 Sports and seasons entry page** (product, should, S; owner: not yet, 2026-12-21): `/seasons`, each sport's seasons with records; ask again after T32 unless T33 absorbs it.

## Done

| ID | Task | Done on |
|---|---|---|
| T38 | Table of contents | 2026-12-23 |
| T36 | Hardening | 2026-12-23 |
| T39 | Collapsible sections | 2026-12-23 |
| T37 | Test data apart from the data | 2026-12-24 |
| T43 | Fast data check | 2026-12-24 |
| T29 | Player page | 2026-12-24 |
| T47 | Faster CI, fewer tests, shorter docs | 2026-12-24 |
| T17 | Browser tests (Playwright) | 2026-12-24 |
| T49 | Song page | 2026-12-25 |
| T46 | Legends behind the section's title | 2026-12-25 |

Earlier tasks: git history; each decision row names its task.
