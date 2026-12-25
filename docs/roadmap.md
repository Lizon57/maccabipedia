# Roadmap

Always 10 open tasks. The user picks one; its owner runs it (`CLAUDE.md`). A task's notes (measured facts, owner's answers) are in `roadmap-notes.md`: read them when it is picked. When a task is picked its notes section moves into the task file, and `/task-finish` deletes it from `roadmap-notes.md`. A finished task moves to **Done** (the last 10 stay); `/task-finish` refills and re-ranks.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day or less) / M (a few days) / L (a week+).
- **Parked:** candidates outside the 10, in order; the first come back at the next refill.
- **Health review** every 3 finished tasks. Last: T65, 2026-12-25; 0 finished since.
  - Dropped, to revisit: `roadmap-notes.md`, end.
  - Dropped: T21, season page by competition (owner, 2026-12-22; T31 replaced it).
  - Open owner decision: O3, is the API public (if not, block the `/api/*` rewrite in production).

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T59 | **Small fixes from the health review.** Links inside a page (the skip link, a song's notes and sources) must not break Back; the browser tests' axe check waits for a still page; small clean-ups. | tech | should | S | open |
| 2 | T32 | **The whole wiki goes in.** The full export, static JSON and ID registry committed (D55, D101), so player pages show whole careers. The owner said yes on 2026-12-24; it starts with the owner's four answers (notes). | tech | should | L | open |
| 3 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts the dark bar shows on each page (season, game, player, opponent; per sport), in what order, then build; the song page's bar stays as chosen in T49. | product | should | S | open |
| 4 | T55 | **Hovers and transitions (ריחוף ומעברים).** Go over every hover and press, choose one set of transitions with the owner, build it. | product | should | S | open |
| 5 | T54 | **Richer tiles (כרטיסים עשירים).** The song tile becomes one shared tile with richer variants for the other portals; mockups first. After T55, before T44, T58, T33 and T51. | product | should | M | open |
| 6 | T44 | **Players list (כל השחקנים)** at `/<sport>/players`: every player of the sport, found by name, sorted, filtered by position or decade, linking to his page; mockups first. Needs T32 and one new API endpoint. | product | should | M | open |
| 7 | T33 | **Home page (דף הבית)** at `/`: three mockups on real data for the owner to pick from, with "היום לפני…", the latest seasons and the last games per sport. Needs T32 and one new API endpoint. | product | should | M | open |
| 8 | T51 | **Songs on the player and season pages (שירים).** The player page lists the player's songs, the season page the songs first sung that season. After T32 and T54, uses T54's tile. | product | should | S | open |
| 9 | T61 | **Loading and error states (טעינה ושגיאות).** A loading state while a page opens or a list filters, and a message with "נסו שוב" when it fails. Mockups first; after T55. | product | should | M | open |
| 10 | T62 | **Logger.** One logger for the API and the web server, JSON lines (D25), each request and error with one ID. | tech | should | S | open |

## Parked

Owner, need, effort.

1. **T58 Opponents list (כל היריבות)** (product, should, M): `/<sport>/opponents`: every club with an official game, one row across its names (D140), found by any name, sorted by games or name, filtered by country, with its record; mockups first. Best after T32 and T44, whose filter box it reuses.
2. **T57 Collectible items tiles (פריטי אספנות)** (product, should, M): export the wiki's posters, tickets, programmes and scarves per game, and fill the opponent page's tiles with real numbers and their items. Best after T32; builds the export T40 uses.
3. **T66 Test site on a server (staging)** (tech, should, M): the site on its planned server (D18, D24) from production builds, behind a login and hidden from search engines, updated from `main`. After T32 and T62; the owner opens and pays for the server.
4. **T63 Site usage and errors report (דוח שימוש ותקלות)** (product, should, M): a private dashboard: pages opened, searches, clicks, errors met. After T62 and T66; the owner first picks what is counted, no personal data.
5. **T20 Icons (סמלים)** (product, should, S): one icon set, chosen by the owner from a picture; first in the game page's facts strip, in place of its words (screen readers still hear them). After T45.
6. **T40 Media icons on the match cards (אייקוני מדיה)** (product, should, M): an icon per kind of media the wiki has of the game (ticket, newspapers, photos, video, programme); version 1 has no links. After T32; uses T57's export; can take T20's icons.
7. **T52 API address and security headers** (tech, nice, S): `/api/sports/{sport}/seasons/{season}/games` becomes `/seasons/{season}`, as it returns the whole season page; `X-Powered-By` and, in production, the API's open docs page go off, the basic security headers go on.
8. **T13 Game search (חיפוש משחקים)** (product, should, M): `/<sport>/games` as T31's cards, filtered by season, competition, opponent, home / away and result, with a count and a record. Needs T32, a paged endpoint.
9. **Competition and venue pages (מפעלים ומגרשים)** (product, should, M): a page per competition and per venue: Maccabi's games there, record and seasons (a competition: titles too), linked from the game page. Needs T32.
10. **Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; needs T32; the owner first decides one page or two for a player-coach.
11. **T53 Picture storage** (tech, should, M): one outside storage for the site's pictures (R2, D21), starting with the song stills, the banner photos and the CD cover. No component changes.
12. **T34 Coach and team photos** (product, should, M): coaches' and team photos on the season page; needs T53, and first settles the rights (D27).
13. **T28 People: names, renames and the cross-sport merge** (tech, should, S): a person's several names join by wiki page, a person in two sports gets one ID (D36).
14. **Postgres store** (tech, should, L): a `PostgresStore` along `docs/schema/` that fills `RecordStore`'s row methods (D134) and passes the store contract tests (D65); waits until something needs it (D101).
15. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
16. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/T06-site-shell.md`).
17. **Sports filter** (product, nice, M): the header chips become toggle buttons kept in the browser, shaping the menus.
18. **Site search** (product, should, L): turns on the header search; players and opponents now have pages.
19. **Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).
20. **T09 Sports and seasons entry page** (product, should, S; owner: not yet, 2026-12-21): `/seasons`, each sport's seasons with records; ask again after T32, unless in T33.

## Done

| ID | Task | Done on |
|---|---|---|
| T27 | Design-system pass | 2026-12-25 |
| T41 | Page assembly out of the store, and fixes from the browser tests | 2026-12-25 |
| T50 | Songs portal | 2026-12-25 |
| T56 | Browser tests in CI: two jobs, and the dropped connection fixed | 2026-12-25 |
| T11 | Clubs, competitions and venues across renames | 2026-12-25 |
| T19 | Opponent page | 2026-12-25 |
| T42 | Season leaders | 2026-12-25 |
| T60 | Top players on the opponent page | 2026-12-25 |
| T64 | Backend review: bugs (coaches without lineup, export retries, digits, season page values) | 2026-12-25 |
| T65 | Backend cleanups: table names once, the build in steps, the API without the build package | 2026-12-25 |

Earlier tasks: git history; each decision row names its task.
