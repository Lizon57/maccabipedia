# Roadmap

Always 10 open tasks. The user picks one; its owner runs it (`CLAUDE.md`). Its notes in `roadmap-notes.md` then move into the task file. A finished task moves to **Done** (the last 10 stay); `/task-finish` refills and re-ranks.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day or less) / M (a few days) / L (a week+).
- **Parked:** candidates outside the 10, in order; the first come back at the next refill.
- **Health review** every 3 finished tasks. Last: T76, 2026-12-26; 2 finished since.
  - Dropped, to revisit: `roadmap-notes.md`, end.
  - Open owner decisions: O3, is the API public (if not, block the `/api/*` rewrite in production).

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T72 | **Safe export and a faster gate.** An export or build stops when a sport lost seasons or games. The back-end gate comes down from about 74 s. Before T57. | tech | should | S | open |
| 2 | T73 | **Old seasons tidy-up.** Fixes "שיאנים" opening on an empty tab, blank screens under short pages, unknown numbers without `*` or "–", and points that differ between season card and player page. | product | should | S | open |
| 3 | T77 | **Lighter, faster pages.** Season and opponent pages send their big blocks once (heaviest season page about 36 KB, nothing the reader sees removed); an opponent page loses its extra half second on a slow phone. Page-only styles and fewer links asked ahead stay only if the speed check gains; tables stop moving on load. | tech | should | M | open |
| 4 | T57 | **Collectible numbers (מספרי פריטי האספנות).** Export the items per game, so the opponent and season tiles show real counts; no pictures or links (T69). After T72. | product | should | M | open |
| 5 | T75 | **Titles (כל התארים)** at `/titles`: every official title, by branch and competition, with a count, each year linking to its season; mockups first. One new API endpoint; turns on the menu's "תארים". | product | should | S | open |
| 6 | T44 | **Players list (כל השחקנים)** at `/players`: every player, found by name, sorted, filtered by branch, position or decade; mockups first. One new API endpoint; turns on the menu's "שחקנים". | product | should | M | open |
| 7 | T33 | **Home page (דף הבית)** at `/`: the owner picks from three mockups on real data, with "היום לפני…", the latest seasons and last games per sport. One new API endpoint. | product | should | M | open |
| 8 | T51 | **Songs on the player page (שירים בעמוד השחקן).** The player's songs on their page, on today's song tile; no songs, no section. No export. | product | should | S | open |
| 9 | T70 | **Tab icon and link preview (סמל הלשונית).** Our icon in browser tabs and on a phone's home screen (today `/favicon.ico` is a 404); title, line and picture when a page is shared; the owner picks the icon. Before T67. | product | should | S | open |
| 10 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts the dark bar shows per page and sport, in what order, then build; not the song page. | product | should | S | open |

## Parked

Owner, need, effort.

1. **T09 All seasons (כל העונות)** (product, should, S): `/seasons`, each sport's seasons with records and titles, and the menu's "עונות". Waits for the owner's yes.
2. **T55 Hovers and transitions (ריחוף ומעברים)** (product, should, S): one set for every hover and press, chosen with the owner.
3. **T80 External articles (כתבות חיצוניות)** (product, should, S): links to articles, about 80 seasons, mostly basketball. A wikitext export, after T72 and T77.
4. **T81 The season's story (סיכום העונה)** (product, should, M): its opening on the season page, 58 seasons; where the rest is read: decided when picked. Photos wait for T53 and D27. After T72 and T77.
5. **T82 Player height and table links (גובה וקישורים בטבלאות)** (product, should, S): height on squad cards, the missing opponent links in basketball tables. After T77.
6. **T58 Opponents list (כל היריבות)** (product, should, M): `/<sport>/opponents`, every club with an official game, by name, games or country, with its record; mockups first. After T44 (its filter box).
7. **T13 Game search (חיפוש משחקים)** (product, should, M): T31's cards, filtered by branch, season, competition, opponent, home / away, result, official, with count and record; the menu's "חיפוש משחק". A paged endpoint.
8. **T54 Richer tiles (כרטיסים עשירים)** (product, should, M): richer variants of the song tile for the other portals; mockups first. After T55.
9. **T67 Test site on a server (staging)** (tech, should, M): the site on its server (D18, D24), behind a login, hidden from search, updated from `main`. The owner opens and pays for it.
10. **T83 Found a mistake? (מצאתם טעות?)** (product, should, S): a link at every page's foot to the wiki's contact form, naming the page. After T67; first check the form can take a page name.
11. **T71 Numbers that open their list (מספר שפותח רשימה)** (product, should, M): a count (wins, draws, clean sheets) opens exactly those games. After T13.
12. **T63 Site usage and errors report (דוח שימוש ותקלות)** (product, should, M): a private dashboard of pages, searches, clicks, errors; the owner first picks which. After T67.
13. **T20 Icons (סמלים)** (product, should, S): one set, the owner's choice; first in the game page's facts strip, in place of words. After T45.
14. **T40 Media icons on the match cards (אייקוני מדיה)** (product, should, M): an icon per kind of media the wiki has; version 1 has no links. Uses T57's export.
15. **Competition and venue pages (מפעלים ומגרשים)** (product, should, M): Maccabi's games, record and seasons there (a competition: titles too), linked from games.
16. **Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; the owner decides one page or two for a player-coach.
17. **T53 Picture storage** (tech, should, M): one outside storage for pictures (R2, D21), song pages first.
18. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a tile opens, for 100+ items; mockups first. After T57, T54, T53 and the rights answer (T34, D27).
19. **T34 Coach and team photos** (product, should, M): on the season page; needs T53, and first settles the rights (D27).
20. **T28 People: names, renames and the cross-sport merge** (tech, should, S): several names join by wiki page, a person in two sports gets one ID (D36).
21. **Postgres store** (tech, should, L): along `docs/schema/`, passing the store contract tests (D65, D134); waits until something needs it (D101).
22. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
23. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/T06-site-shell.md`).
24. **Sports filter** (product, nice, M): header chips as toggles that shape the menus. Owner: drop it? The menu's balls do this (D157).
25. **Site search** (product, should, L): turns on the header search.
26. **Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).

## Done

| ID | Task | Done on |
|---|---|---|
| T61 | Loading and error states | 2026-12-25 |
| T66 | Collectible group tiles | 2026-12-26 |
| T62 | Logger | 2026-12-26 |
| T52 | API address, docs pages off, security headers | 2026-12-26 |
| T68 | Collectibles on the season page | 2026-12-26 |
| T32 | The whole wiki | 2026-12-26 |
| T74 | The wiki's menu, a ball per branch | 2026-12-26 |
| T76 | Faster site | 2026-12-26 |
| T78 | Season tables | 2026-12-26 |
| T79 | Season numbers | 2026-12-26 |

Earlier tasks: git history; each decision row names its task.
