# Parked tasks

Candidates outside the open list of `roadmap.md`, in order: the first return when `/task-finish` refills it. In brackets: owner, need, effort. A task's measured facts, the owner's answers and what it waits for are in `roadmap/T<nn>.md`, when it has any.

1. **T67 Test site on a server (staging)** (tech, should, M): on its server (D18, D24), behind a login, updated from `main`. Waits for the owner's Hetzner and Cloudflare accounts.
2. **T105 Real footnotes (הערות מהוויקי)** (product, should, M): the wiki's own `<ref>`s in place of the sample notes on season, player and game pages.
3. **T143 A smaller card photo for phones (תמונה קטנה לכרטיסים)** (tech, nice, S): a 480 size in the picture Worker, so the seasons page's long lists are lighter on a phone; today a card takes the 800. A deploy: waits for the owner's yes, and for the token while it lasts (`pictures.md`).
4. **T54 Richer tiles (כרטיסים עשירים)** (product, should, M): richer variants of the song tile for the other portals; mockups first. After T156.
5. **T83 Found a mistake? (מצאתם טעות?)** (product, should, S): a link at every page's foot to the wiki's contact form, naming the page. After T67.
6. **T71 Numbers that open their list (מספר שפותח רשימה)** (product, should, M): a count (wins, draws, clean sheets) opens exactly those games.
7. **T163 Review the game search's banner (באנר חיפוש המשחקים)** (product, should, S): its slides teach the search, unlike the other portals' photos: go over the words, the pictures and the example searches with the owner (2026-12-30).
8. **T165 Advanced game search (חיפוש משחקים מתקדם)** (product, should, L): many more filters than T13's ten, on a page or a screen of its own, so the simple one stays calm: exact dates and weekday, goals for and against, technical results, their coach, country, referee, crowd, up to two players and what they did in the game, kits, and games with a video or items (the wiki's form has most). The owner picks which (2026-12-30). After T145.
9. **T63 Site usage and errors report (דוח שימוש ותקלות)** (product, should, M): a private dashboard of pages, searches, clicks, errors; the owner picks which. After T67.
10. **T20 Icons (סמלים)** (product, should, S): one set, the owner's choice; first in the game page's facts strip, in place of words. After T45.
11. **T148 Venue pages (עמוד מתקן)** (product, should, M): a place's details, Maccabi's record and games there; the portal's cards (T146) and the games then link to it.
12. **T135 Coach page (עמוד מאמן)** (product, should, M): a head coach's games, record, seasons, titles; one page or two for a player-coach?
13. **T134 Competition pages (מפעלים)** (product, should, M): Maccabi's games, record, seasons and titles there, linked from games; a list page for the menu.
14. **T111 Richer banners on the trophy pages (באנרים עשירים לעמודי התארים)** (product, should, S): more detailed banners on the titles portal and the three cabinets. After T53.
15. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a tile opens, for 100+ items; mockups first. After T54, T53 and the rights answer (T34, D27).
16. **T34 Coach and team photos** (product, should, M): on the season page; first settles the rights (D27).
17. **T28 People: names, renames and the cross-sport merge** (tech, should, S): several names join by wiki page, a person in two sports gets one ID (D36).
18. **T136 Postgres store** (tech, should, L): along `docs/planning/schema/`, passing the store contract tests (D65, D134); waits until something needs it (D101).
19. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
20. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/done/T06-site-shell.md`).
21. **T137 Sports filter** (product, nice, M): header chips as toggles that shape the menus, with the branch marked in the phone menu (T154). The owner wants it (2026-12-30).
22. **T138 Site search** (product, should, L): turns on the header search.
23. **T139 Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).
24. **T109 A title added to or taken from one player (תיקון תואר לשחקן)** (product, should, S): an editor corrects who won a title. Waits for content editing on the new site.
25. **T81 The season's story (סיכום העונה)** (product, should, M): the opening of the wiki's own season summary on the season page, for the 58 seasons that have one. Waits for the free text system (the owner, 2026-12-30).
26. **T101 One page per club (עמוד אחד לכל יריבה)** (tech, should, S): a club with two pages, mostly in basketball, gets one. Waits for the owner's rules.
27. **T33 Home page (דף הבית)** (product, nice, M): at `/`, in place of the progress board (T158). Among the last things the owner wants (2026-12-29).
28. **T166 Live chatbot (צ'אטבוט חי)** (product, nice, L): the first steps of a chat that answers questions about Maccabi from our own data, with a hard limit on cost (D23; the model: O5; `planning/launch-phases.md`, phase 12). For the far future (the owner, 2026-12-30): after the site is live and T138.
