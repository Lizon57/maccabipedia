# Parked tasks

Candidates outside the open list of `roadmap.md`, in order: the first return when `/task-finish` refills it. In brackets: owner, need, effort. A task's measured facts, the owner's answers and what it waits for are in `roadmap/T<nn>.md`, when it has any.

1. **T116 Opponent games in two steps ("כל המשחקים" בשני שלבים)** (tech, should, M): an opponent page loads with 10 games, and "הצג הכל" brings the rest, so the page is lighter.
2. **T13 Game search (חיפוש משחקים)** (product, should, M): T31's cards, filtered by branch, season, competition, opponent, home / away, result, official, with count and record; the menu's "חיפוש משחק". A paged endpoint.
3. **T117 Every full-width section folds (כל אזור ברוחב מלא מתקפל)** (product, should, S): a section alone in its row, with no box beside it, gets the plus and minus; two side by side do not.
4. **T118 Long lists come in pieces (רשימות ארוכות נטענות בחלקים)** (tech, should, M): "הצג הכל" brings only the next rows, and scrolling down in the box asks for more, so a page and each answer carry only what is needed.
5. **T119 A contents list by rule (תוכן עניינים לפי כלל)** (product, should, S): a page with more than 3 section titles gets the table of contents; the rule goes in `conventions.md`.
6. **T120 Wide tables on phones (טבלאות רחבות בנייד)** (product, should, M): decide with the owner, table by table, what a phone shows and what it drops, so a reader scrolls sideways less.
7. **T107 A second dev server** (tech, should, S): on ports of its own, `pnpm dev` uses its own build folder, so agents see a change at once beside the owner's site.
8. **T67 Test site on a server (staging)** (tech, should, M): on its server (D18, D24), behind a login, updated from `main`. Waits for the owner's Hetzner and Cloudflare accounts.
9. **T105 Real footnotes (הערות מהוויקי)** (product, should, M): the wiki's own `<ref>`s in place of the sample notes on season, player and game pages.
10. **T80 External articles (כתבות חיצוניות)** (product, should, S): links to articles on the season page: 63 basketball seasons, already in the raw data, none in volleyball; football comes with T81's export.
11. **T89 Collectibles on the game page (פריטי אספנות בעמוד המשחק)** (product, should, S): how many posters, tickets, programmes and scarves that game has, only the kinds it has. No export, pictures or links.
12. **T143 A smaller card photo for phones (תמונה קטנה לכרטיסים)** (tech, nice, S): a 480 size in the picture Worker, so the seasons page's long lists are lighter on a phone; today a card takes the 800. A deploy: waits for the owner's yes, and for the token while it lasts (`pictures.md`).
13. **T54 Richer tiles (כרטיסים עשירים)** (product, should, M): richer variants of the song tile for the other portals; mockups first. After T55.
14. **T83 Found a mistake? (מצאתם טעות?)** (product, should, S): a link at every page's foot to the wiki's contact form, naming the page. After T67.
15. **T85 What is missing (מה חסר לנו)** (product, nice, M): a page per branch listing the seasons and games with no lineup, scorers or points, each linking to its game, for editors.
16. **T71 Numbers that open their list (מספר שפותח רשימה)** (product, should, M): a count (wins, draws, clean sheets) opens exactly those games. After T13.
17. **T63 Site usage and errors report (דוח שימוש ותקלות)** (product, should, M): a private dashboard of pages, searches, clicks, errors; the owner picks which. After T67.
18. **T20 Icons (סמלים)** (product, should, S): one set, the owner's choice; first in the game page's facts strip, in place of words. After T45.
19. **T40 Media icons on the match cards (אייקוני מדיה)** (product, should, M): an icon per kind of media the wiki has; version 1 has no links. Uses T57's stored items.
20. **T134 Competition pages (מפעלים)** (product, should, M): Maccabi's games, record, seasons and titles there, linked from games; a list page for the menu.
21. **T135 Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; one page or two for a player-coach?
22. **T111 Richer banners on the trophy pages (באנרים עשירים לעמודי התארים)** (product, should, S): more detailed banners on the titles portal and the three cabinets. After T53.
23. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a tile opens, for 100+ items; mockups first. After T54, T53 and the rights answer (T34, D27).
24. **T34 Coach and team photos** (product, should, M): on the season page; first settles the rights (D27).
25. **T28 People: names, renames and the cross-sport merge** (tech, should, S): several names join by wiki page, a person in two sports gets one ID (D36).
26. **T136 Postgres store** (tech, should, L): along `docs/planning/schema/`, passing the store contract tests (D65, D134); waits until something needs it (D101).
27. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
28. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/done/T06-site-shell.md`).
29. **T137 Sports filter** (product, nice, M): header chips as toggles that shape the menus. Owner: drop it (D157)?
30. **T138 Site search** (product, should, L): turns on the header search.
31. **T139 Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).
32. **T109 A title added to or taken from one player (תיקון תואר לשחקן)** (product, should, S): an editor corrects who won a title. Waits for content editing on the new site.
33. **T147 One name for a place in every branch (שם אחד למתקן בכל הענפים)** (tech, should, S): `venue` everywhere: raw files, code, the target SQL (the owner, 2026-12-29).
34. **T148 Venue pages (עמוד מתקן)** (product, should, M): a place's details, Maccabi's record and games there; the portal's cards (T146) and the games then link to it.
35. **T101 One page per club (עמוד אחד לכל יריבה)** (tech, should, S): a club with two pages, mostly in basketball, gets one. Waits for the owner's rules.
36. **T33 Home page (דף הבית)** (product, nice, M): at `/`. Among the last things the owner wants (2026-12-29).
