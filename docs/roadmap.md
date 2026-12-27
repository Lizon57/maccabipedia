# Roadmap

Always 10 open tasks. The user picks one; its owner runs it (`CLAUDE.md`). Its notes in `roadmap-notes.md` then move into the task file. A finished task moves to **Done** (the last 10 stay); `/task-finish` refills and re-ranks.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day or less) / M (a few days) / L (a week+).
- **Parked:** candidates outside the 10, in order; the first return at the next refill.
- **Health review** every 3 finished tasks. Last: T91, 2026-12-27; 0 finished since.
  - Dropped, to revisit: `roadmap-notes.md`, end.
  - Open owner decisions: O3, is the API public (if not, block the `/api/*` rewrite in production).

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T95 | **One button, one focus outline.** The pill buttons become one shared block, every focus outline a token, and the branch balls move to the shared blocks. Nothing changes for the reader; hovers stay in T55. | tech | should | S | open |
| 2 | T33 | **Home page (דף הבית)** at `/`: the owner picks from three mockups on real data, with "היום לפני…", the latest seasons and last games per sport. One new API endpoint. | product | should | M | open |
| 3 | T44 | **Players list (כל השחקנים)** at `/players`: every player, found by name, sorted, filtered by branch, position or decade; mockups first. One new API endpoint; turns on the menu's "שחקנים". | product | should | M | open |
| 4 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts it shows per page and sport, in what order, then build; not the song page. | product | should | S | open |
| 5 | T92 | **First and last games (המשחקים שלו).** On the player page: his first game, first goal or basket, best scoring game and last game, each linking to its game; mockups first. No export. | product | should | M | open |
| 6 | T88 | **Large text on every page.** The 200% text test also covers opponent pages, the songs portal, and football and volleyball games; a phone's header chips fit, and the banner's words stay readable on a tablet. | tech | should | S | open |
| 7 | T93 | **Most titled players (שיאני התארים).** In each branch's trophy cabinet, the players who won the most titles there, each linking to his page; mockups first. No export. | product | should | M | open |
| 8 | T81 | **The season's story (סיכום העונה).** The opening of the wiki's own season summary on the season page, for the 58 seasons that have one; no story, no section. Where the rest is read is settled with the owner in mockups; no photos (T53, D27). | product | should | M | open |
| 9 | T70 | **Tab icon and link preview (סמל הלשונית).** Our icon in tabs and on a phone's home screen; title, line and picture when a page is shared. The owner picks the icon. | product | should | S | open |
| 10 | T82 | **Player height and table links (גובה וקישורים בטבלאות).** Height on squad cards (basketball, volleyball) and missing opponent links in basketball season tables. No export. | product | should | S | open |

## Parked

Owner, need, effort.

1. **T89 Collectibles on the game page (פריטי אספנות בעמוד המשחק)** (product, should, S): how many posters, tickets, programmes and scarves that game has, only the kinds it has. No export, pictures or links.
2. **T80 External articles (כתבות חיצוניות)** (product, should, S): links to articles, about 80 seasons, mostly basketball. Basketball's are in the raw data; football comes with T81's export.
3. **T55 Hovers and transitions (ריחוף ומעברים)** (product, should, S): one set for every hover and press, chosen with the owner.
4. **T09 All seasons (כל העונות)** (product, should, S): `/seasons`, each sport's seasons with records and titles, and the menu's "עונות". Waits for the owner's yes.
5. **T58 Opponents list (כל היריבות)** (product, should, M): `/<sport>/opponents`, every club with an official game, by name, games or country, with its record; mockups first. After T44 (its filter box).
6. **T13 Game search (חיפוש משחקים)** (product, should, M): T31's cards, filtered by branch, season, competition, opponent, home / away, result, official, with count and record; the menu's "חיפוש משחק". A paged endpoint.
7. **T54 Richer tiles (כרטיסים עשירים)** (product, should, M): richer variants of the song tile for the other portals; mockups first. After T55.
8. **T67 Test site on a server (staging)** (tech, should, M): the site on its server (D18, D24), behind a login, hidden from search, updated from `main`.
9. **T83 Found a mistake? (מצאתם טעות?)** (product, should, S): a link at every page's foot to the wiki's contact form, naming the page. After T67.
10. **T85 What is missing (מה חסר לנו)** (product, nice, M): a page per branch listing the seasons and games with no lineup, scorers or points, each linking to its game, for editors.
11. **T71 Numbers that open their list (מספר שפותח רשימה)** (product, should, M): a count (wins, draws, clean sheets) opens exactly those games. After T13.
12. **T63 Site usage and errors report (דוח שימוש ותקלות)** (product, should, M): a private dashboard of pages, searches, clicks, errors; the owner picks which. After T67.
13. **T20 Icons (סמלים)** (product, should, S): one set, the owner's choice; first in the game page's facts strip, in place of words. After T45.
14. **T40 Media icons on the match cards (אייקוני מדיה)** (product, should, M): an icon per kind of media the wiki has; version 1 has no links. Uses T57's stored items.
15. **Competition and venue pages (מפעלים ומגרשים)** (product, should, M): Maccabi's games, record and seasons there (a competition: titles too), linked from games.
16. **Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; the owner decides one page or two for a player-coach.
17. **T53 Picture storage** (tech, should, M): outside storage for pictures (R2, D21), songs first.
18. **T87 All player photos (תמונות שחקנים)** (product, should, M): the other 659 player photos in the T86 card; after T53 (`roadmap-notes.md`).
19. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a tile opens, for 100+ items; mockups first. After T54, T53 and the rights answer (T34, D27).
20. **T34 Coach and team photos** (product, should, M): on the season page; needs T53, and first settles the rights (D27).
21. **T28 People: names, renames and the cross-sport merge** (tech, should, S): several names join by wiki page, a person in two sports gets one ID (D36).
22. **Postgres store** (tech, should, L): along `docs/schema/`, passing the store contract tests (D65, D134); waits until something needs it (D101).
23. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
24. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/T06-site-shell.md`).
25. **Sports filter** (product, nice, M): header chips as toggles that shape the menus. Owner: drop it? The menu's balls do this (D157).
26. **Site search** (product, should, L): turns on the header search.
27. **Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).

## Done

| ID | Task | Done on |
|---|---|---|
| T77 | Opponent pages sooner | 2026-12-26 |
| T73 | Old seasons tidy-up | 2026-12-26 |
| T86 | A profile photo in the player hero | 2026-12-26 |
| T84 | Room on season pages | 2026-12-26 |
| T57 | Collectible numbers | 2026-12-27 |
| T90 | One order for text sizes and spacing | 2026-12-27 |
| T51 | From the stand and the album | 2026-12-27 |
| T75 | Titles | 2026-12-27 |
| T94 | Pages that wake up faster | 2026-12-27 |
| T91 | Room for new wiki data | 2026-12-27 |

Earlier tasks: git history; each decision row names its task.
