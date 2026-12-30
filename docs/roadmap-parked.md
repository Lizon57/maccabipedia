# Parked tasks

Candidates outside the open list of `roadmap.md`, in order: the first return when `/task-finish` refills it. In brackets: owner, need, effort. A task's measured facts, the owner's answers and what it waits for are in `roadmap/T<nn>.md`, when it has any.

1. **T120 Wide tables on phones (טבלאות רחבות בנייד)** (product, should, M): decide with the owner, table by table, what a phone shows and what it drops, so a reader scrolls sideways less.
2. **T118 Long lists come in pieces (רשימות ארוכות נטענות בחלקים)** (tech, should, M): "הצג הכל" brings only the next rows, and scrolling down in the box asks for more, so a page and each answer carry only what is needed. After T116.
3. **T67 Test site on a server (staging)** (tech, should, M): on its server (D18, D24), behind a login, updated from `main`. Waits for the owner's Hetzner and Cloudflare accounts.
4. **T105 Real footnotes (הערות מהוויקי)** (product, should, M): the wiki's own `<ref>`s in place of the sample notes on season, player and game pages.
5. **T80 External articles (כתבות חיצוניות)** (product, should, S): links to articles on the season page: 63 basketball seasons, already in the raw data, none in volleyball; football comes with T81's export.
6. **T89 Collectibles on the game page (פריטי אספנות בעמוד המשחק)** (product, should, S): how many posters, tickets, programmes and scarves that game has, only the kinds it has. No export, pictures or links.
7. **T143 A smaller card photo for phones (תמונה קטנה לכרטיסים)** (tech, nice, S): a 480 size in the picture Worker, so the seasons page's long lists are lighter on a phone; today a card takes the 800. A deploy: waits for the owner's yes, and for the token while it lasts (`pictures.md`).
8. **T54 Richer tiles (כרטיסים עשירים)** (product, should, M): richer variants of the song tile for the other portals; mockups first. After T156.
9. **T83 Found a mistake? (מצאתם טעות?)** (product, should, S): a link at every page's foot to the wiki's contact form, naming the page. After T67.
10. **T85 What is missing (מה חסר לנו)** (product, nice, M): a page per branch listing the seasons and games with no lineup, scorers or points, each linking to its game, for editors.
11. **T71 Numbers that open their list (מספר שפותח רשימה)** (product, should, M): a count (wins, draws, clean sheets) opens exactly those games. After T13.
12. **T63 Site usage and errors report (דוח שימוש ותקלות)** (product, should, M): a private dashboard of pages, searches, clicks, errors; the owner picks which. After T67.
13. **T20 Icons (סמלים)** (product, should, S): one set, the owner's choice; first in the game page's facts strip, in place of words. After T45.
14. **T40 Media icons on the match cards (אייקוני מדיה)** (product, should, M): an icon per kind of media the wiki has; version 1 has no links. Uses T57's stored items.
15. **T134 Competition pages (מפעלים)** (product, should, M): Maccabi's games, record, seasons and titles there, linked from games; a list page for the menu.
16. **T135 Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; one page or two for a player-coach?
17. **T111 Richer banners on the trophy pages (באנרים עשירים לעמודי התארים)** (product, should, S): more detailed banners on the titles portal and the three cabinets. After T53.
18. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a tile opens, for 100+ items; mockups first. After T54, T53 and the rights answer (T34, D27).
19. **T34 Coach and team photos** (product, should, M): on the season page; first settles the rights (D27).
20. **T28 People: names, renames and the cross-sport merge** (tech, should, S): several names join by wiki page, a person in two sports gets one ID (D36).
21. **T136 Postgres store** (tech, should, L): along `docs/planning/schema/`, passing the store contract tests (D65, D134); waits until something needs it (D101).
22. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
23. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/done/T06-site-shell.md`).
24. **T137 Sports filter** (product, nice, M): header chips as toggles that shape the menus, with the branch marked in the phone menu (T154). The owner wants it (2026-12-30).
25. **T138 Site search** (product, should, L): turns on the header search.
26. **T139 Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).
27. **T109 A title added to or taken from one player (תיקון תואר לשחקן)** (product, should, S): an editor corrects who won a title. Waits for content editing on the new site.
28. **T81 The season's story (סיכום העונה)** (product, should, M): the opening of the wiki's own season summary on the season page, for the 58 seasons that have one. Waits for the free text system (the owner, 2026-12-30).
29. **T147 One name for a place in every branch (שם אחד למתקן בכל הענפים)** (tech, should, S): `venue` everywhere: raw files, code, the target SQL (the owner, 2026-12-29).
30. **T148 Venue pages (עמוד מתקן)** (product, should, M): a place's details, Maccabi's record and games there; the portal's cards (T146) and the games then link to it.
31. **T101 One page per club (עמוד אחד לכל יריבה)** (tech, should, S): a club with two pages, mostly in basketball, gets one. Waits for the owner's rules.
32. **T33 Home page (דף הבית)** (product, nice, M): at `/`. Among the last things the owner wants (2026-12-29).
