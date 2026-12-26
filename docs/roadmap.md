# Roadmap

Always 10 open tasks. The user picks one; its owner runs it (`CLAUDE.md`). A task's notes (measured facts, owner's answers) are in `roadmap-notes.md`: read them when it is picked. When a task is picked its notes section moves into the task file, and `/task-finish` deletes it from `roadmap-notes.md`. A finished task moves to **Done** (the last 10 stay); `/task-finish` refills and re-ranks.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day or less) / M (a few days) / L (a week+).
- **Parked:** candidates outside the 10, in order; the first come back at the next refill.
- **Health review** every 3 finished tasks. Last: T68, 2026-12-26; 1 finished since.
  - Dropped, to revisit: `roadmap-notes.md`, end.
  - Dropped: T21, season page by competition (owner, 2026-12-22; T31 replaced it).
  - Open owner decision: O3, is the API public (if not, block the `/api/*` rewrite in production).

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T72 | **Safe export and a faster gate.** An export or build stops when the wiki's answer has shrunk (a sport losing seasons or games). The back-end gate comes down from about 74 s, first by working out a basketball game's known stats once. Before T57's export. | tech | should | S | open |
| 2 | T44 | **Players list (כל השחקנים)** at `/<sport>/players`: every player of the sport, found by name, sorted, filtered by position or decade, linking to his page; mockups first. One new API endpoint; turns on "כל השחקנים" on the player page. | product | should | M | open |
| 3 | T33 | **Home page (דף הבית)** at `/`: three mockups on real data for the owner to pick from, with "היום לפני…", the latest seasons and the last games per sport. One new API endpoint. | product | should | M | open |
| 4 | T58 | **Opponents list (כל היריבות)** at `/<sport>/opponents`: every club with an official game, one row across its names (D140), found by any name, sorted by games or name, filtered by country, with its record; mockups first. One new API endpoint; after T44, whose filter box it reuses. | product | should | M | open |
| 5 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts the dark bar shows on each page (season, game, player, opponent; per sport), in what order, then build; the song page's bar stays as chosen in T49. | product | should | S | open |
| 6 | T57 | **Collectible numbers (מספרי פריטי האספנות).** Export the items per game, so the tiles on the opponent and season pages show real counts; numbers only, no pictures or links (T69). After T72. | product | should | M | open |
| 7 | T51 | **Songs on the player page (שירים בעמוד השחקן).** The player page lists the player's songs; with T54's tile if it is there. | product | should | S | open |
| 8 | T70 | **Tab icon and link preview (סמל הלשונית).** Our icon in browser tabs and on a phone's home screen (today `/favicon.ico` is a 404), and a title, a line and a picture when a page is shared; the owner picks the icon. Before T67. | product | should | S | open |
| 9 | T55 | **Hovers and transitions (ריחוף ומעברים).** Go over every hover and press, choose one set of transitions with the owner, build it. | product | should | S | open |
| 10 | T54 | **Richer tiles (כרטיסים עשירים).** The song tile becomes one shared tile with richer variants for the other portals; mockups first. After T55. | product | should | M | open |

## Parked

Owner, need, effort.

1. **T09 All seasons (כל העונות)** (product, should, S): `/seasons`, each sport's seasons with records and titles, and the menu's "כל העונות". With the owner's yes it becomes 1 and T54 comes here.
2. **T13 Game search (חיפוש משחקים)** (product, should, M): `/<sport>/games` as T31's cards, filtered by season, competition, opponent, home / away, result and official only, with a count and a record. Needs a paged endpoint.
3. **T73 Old seasons tidy-up** (product, should, S): "שיאנים" opening on an empty tab, blank screens under short pages, unknown numbers without `*` or "–", points that differ between card and player page.
4. **T67 Test site on a server (staging)** (tech, should, M): the site on its planned server (D18, D24) from production builds, behind a login and hidden from search engines, updated from `main`. The owner opens and pays for the server.
5. **T71 Numbers that open their list (מספר שפותח רשימה)** (product, should, M): a count on the season, player and opponent pages (wins, draws, clean sheets) opens the list of exactly those games. After T13.
6. **T63 Site usage and errors report (דוח שימוש ותקלות)** (product, should, M): a private dashboard: pages opened, searches, clicks, errors met. After T67; the owner first picks what is counted, no personal data.
7. **T20 Icons (סמלים)** (product, should, S): one icon set, chosen by the owner from a picture; first in the game page's facts strip, in place of its words (screen readers still hear them). After T45.
8. **T40 Media icons on the match cards (אייקוני מדיה)** (product, should, M): an icon per kind of media the wiki has of the game (ticket, newspapers, photos, video, programme); version 1 has no links. Uses T57's export; can take T20's icons.
9. **Competition and venue pages (מפעלים ומגרשים)** (product, should, M): a page per competition and per venue: Maccabi's games there, record and seasons (a competition: titles too), linked from the game page.
10. **Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; the owner first decides one page or two for a player-coach.
11. **T53 Picture storage** (tech, should, M): one outside storage for the site's pictures (R2, D21), starting with the song stills, the banner photos and the CD cover. No component changes.
12. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a tile opens, for 100+ items; mockups first. After T57, T54, T53 and the rights answer (T34, D27).
13. **T34 Coach and team photos** (product, should, M): coaches' and team photos on the season page; needs T53, and first settles the rights (D27).
14. **T28 People: names, renames and the cross-sport merge** (tech, should, S): a person's several names join by wiki page, a person in two sports gets one ID (D36).
15. **Postgres store** (tech, should, L): a `PostgresStore` along `docs/schema/` that fills `RecordStore`'s row methods (D134) and passes the store contract tests (D65); waits until something needs it (D101).
16. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
17. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/T06-site-shell.md`).
18. **Sports filter** (product, nice, M): the header chips become toggle buttons kept in the browser, shaping the menus.
19. **Site search** (product, should, L): turns on the header search; players and opponents now have pages.
20. **Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).

## Done

| ID | Task | Done on |
|---|---|---|
| T60 | Top players on the opponent page | 2026-12-25 |
| T64 | Backend review: bugs (coaches without lineup, export retries, digits, season page values) | 2026-12-25 |
| T65 | Backend cleanups: table names once, the build in steps, the API without the build package | 2026-12-25 |
| T59 | Small fixes from the health review: Back over a `#` link, a steady axe check | 2026-12-25 |
| T61 | Loading and error states | 2026-12-25 |
| T66 | Collectible group tiles | 2026-12-26 |
| T62 | Logger | 2026-12-26 |
| T52 | API address, docs pages off, security headers | 2026-12-26 |
| T68 | Collectibles on the season page | 2026-12-26 |
| T32 | The whole wiki | 2026-12-26 |

Earlier tasks: git history; each decision row names its task.
