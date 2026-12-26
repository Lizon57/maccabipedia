# Roadmap

Always 10 open tasks. The user picks one; its owner runs it (`CLAUDE.md`). Its notes in `roadmap-notes.md` then move into the task file. A finished task moves to **Done** (the last 10 stay); `/task-finish` refills and re-ranks.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day or less) / M (a few days) / L (a week+).
- **Parked:** candidates outside the 10, in order; the first come back at the next refill.
- **Health review** every 3 finished tasks. Last: T76, 2026-12-26; 1 finished since.
  - Dropped, to revisit: `roadmap-notes.md`, end.
  - Open owner decisions: O3, is the API public (if not, block the `/api/*` rewrite in production); the season page's size limit (T72).

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T79 | **Season numbers (מספרים עונתיים).** A season's full numbers in tabs by kind of competition: games, results, scoring; cards in football; assists, rebounds, steals in basketball. No export, unknown is "–"; mockups first, built after T72. | product | should | M | open |
| 2 | T72 | **Safe export and a faster gate.** An export or build stops when a sport lost seasons or games. The back-end gate comes down from about 74 s; every season page is measured once, for the owner to set its limit. Before T57. | tech | should | S | open |
| 3 | T73 | **Old seasons tidy-up.** Fixes "שיאנים" opening on an empty tab, blank screens under short pages, unknown numbers without `*` or "–", and points that differ between season card and player page. Adds player height to the squad cards. | product | should | S | open |
| 4 | T77 | **Faster opening, opponent pages first.** Remove an opponent page's extra half second on a slow phone, load only a page's own styles, ask ahead for fewer links, send less data. A part stays only if the speed check shows a gain; tables stop moving on load. | tech | should | S | open |
| 5 | T57 | **Collectible numbers (מספרי פריטי האספנות).** Export the items per game, so the opponent and season tiles show real counts; no pictures or links (T69). After T72. | product | should | M | open |
| 6 | T75 | **Titles (כל התארים)** at `/titles`: every official title, by branch and competition, with a count, each year linking to its season; mockups first. One new API endpoint; turns on the menu's "תארים". | product | should | S | open |
| 7 | T44 | **Players list (כל השחקנים)** at `/players`: every player, found by name, sorted, filtered by branch, position or decade; mockups first. One new API endpoint; turns on the menu's "שחקנים". | product | should | M | open |
| 8 | T33 | **Home page (דף הבית)** at `/`: the owner picks from three mockups on real data, with "היום לפני…", the latest seasons and last games per sport. One new API endpoint. | product | should | M | open |
| 9 | T70 | **Tab icon and link preview (סמל הלשונית).** Our icon in browser tabs and on a phone's home screen (today `/favicon.ico` is a 404); title, line and picture when a page is shared; the owner picks the icon. Before T67. | product | should | S | open |
| 10 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts the dark bar shows per page and sport, in what order, then build; not the song page. | product | should | S | open |

## Parked

Owner, need, effort.

1. **T51 Songs on the player page (שירים בעמוד השחקן)** (product, should, S): the player's songs, on today's song tile.
2. **T80 External articles (כתבות חיצוניות)** (product, should, S): links to articles about the season, about 80 seasons, mostly basketball. A wikitext export, after T72.
3. **T81 The season's story (סיכום העונה)** (product, should, M): its opening on the season page, 58 seasons; where the rest is read is decided when picked. Photos wait for T53 and D27. After T72.
4. **T09 All seasons (כל העונות)** (product, should, S): `/seasons`, each sport's seasons with records and titles, and the menu's "עונות". Waits for the owner's yes.
5. **T55 Hovers and transitions (ריחוף ומעברים)** (product, should, S): one set of transitions for every hover and press, chosen with the owner.
6. **T58 Opponents list (כל היריבות)** (product, should, M): `/<sport>/opponents`, every club with an official game, by name, games or country, with its record; mockups first. After T44 (its filter box).
7. **T13 Game search (חיפוש משחקים)** (product, should, M): games as T31's cards, filtered by branch, season, competition, opponent, home / away, result, official, with a count and a record; the menu's "חיפוש משחק". A paged endpoint.
8. **T54 Richer tiles (כרטיסים עשירים)** (product, should, M): richer variants of the song tile for the other portals; mockups first. After T55.
9. **T67 Test site on a server (staging)** (tech, should, M): the site on its server (D18, D24), behind a login, hidden from search engines, updated from `main`. The owner opens and pays for it.
10. **T71 Numbers that open their list (מספר שפותח רשימה)** (product, should, M): a count (wins, draws, clean sheets) opens exactly those games. After T13.
11. **T63 Site usage and errors report (דוח שימוש ותקלות)** (product, should, M): a private dashboard of pages, searches, clicks, errors; the owner first picks what is counted. After T67.
12. **T20 Icons (סמלים)** (product, should, S): one icon set, the owner's choice; first in the game page's facts strip, in place of its words. After T45.
13. **T40 Media icons on the match cards (אייקוני מדיה)** (product, should, M): an icon per kind of media the wiki has of the game; version 1 has no links. Uses T57's export.
14. **Competition and venue pages (מפעלים ומגרשים)** (product, should, M): Maccabi's games there, record and seasons (a competition: titles too), linked from the game page.
15. **Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; the owner decides one page or two for a player-coach.
16. **T53 Picture storage** (tech, should, M): one outside storage for the site's pictures (R2, D21), song pages first.
17. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a tile opens, for 100+ items; mockups first. After T57, T54, T53 and the rights answer (T34, D27).
18. **T34 Coach and team photos** (product, should, M): on the season page; needs T53, and first settles the rights (D27).
19. **T28 People: names, renames and the cross-sport merge** (tech, should, S): a person's several names join by wiki page, a person in two sports gets one ID (D36).
20. **Postgres store** (tech, should, L): a `PostgresStore` along `docs/schema/` that passes the store contract tests (D65, D134); waits until something needs it (D101).
21. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
22. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/T06-site-shell.md`).
23. **Sports filter** (product, nice, M): header chips as toggles that shape the menus. Owner: drop it? The menu's balls do this (D157).
24. **Site search** (product, should, L): turns on the header search.
25. **Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).

## Done

| ID | Task | Done on |
|---|---|---|
| T59 | Small fixes from the health review | 2026-12-25 |
| T61 | Loading and error states | 2026-12-25 |
| T66 | Collectible group tiles | 2026-12-26 |
| T62 | Logger | 2026-12-26 |
| T52 | API address, docs pages off, security headers | 2026-12-26 |
| T68 | Collectibles on the season page | 2026-12-26 |
| T32 | The whole wiki | 2026-12-26 |
| T74 | The wiki's menu, a ball per branch | 2026-12-26 |
| T76 | Faster site | 2026-12-26 |
| T78 | Season tables | 2026-12-26 |

Earlier tasks: git history; each decision row names its task.
