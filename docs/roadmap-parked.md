# Parked tasks

Candidates outside the open list of `roadmap.md`, in order: the first return when `/task-finish` refills it. In brackets: owner, need, effort. A task's measured facts, the owner's answers and what it waits for are in `roadmap/T<nn>.md`, when it has any.

1. **T165 Advanced game search (חיפוש משחקים מתקדם)** (product, should, L): many more filters than T13's ten, on a page or a screen of its own, so the simple one stays calm: exact dates and weekday, goals for and against, technical results, their coach, country, referee, crowd, up to two players and what they did in the game, kits, and games with a video or items (the wiki's form has most). The owner picks which (2026-12-30).
2. **T111 Richer banners on the trophy pages (באנרים עשירים לעמודי התארים)** (product, should, S): more detailed banners on the titles portal and the three cabinets. Waits for the owner's texts and pictures.
3. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a tile opens, for 100+ items; mockups first. After T54, T53 and the rights answer (T34, D27).
4. **T34 Coach and team photos** (product, should, M): on the season page; first settles the rights (D27).
5. **T136 Postgres store** (tech, should, L): along `docs/planning/schema/`, passing the store contract tests (D65, D134); waits until something needs it (D101).
6. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
7. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/done/T06-site-shell.md`).
8. **T137 Sports filter** (product, nice, M): header chips as toggles that shape the menus, with the branch marked in the phone menu (T154). The owner wants it (2026-12-30).
9. **T138 Site search** (product, should, L): turns on the header search.
10. **T139 Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).
11. **T109 A title added to or taken from one player (תיקון תואר לשחקן)** (product, should, S): an editor corrects who won a title. Waits for content editing on the new site.
12. **T81 The season's story (סיכום העונה)** (product, should, M): the opening of the wiki's own season summary on the season page, for the 58 seasons that have one. Waits for the free text system (the owner, 2026-12-30).
13. **T101 One page per club (עמוד אחד לכל יריבה)** (tech, should, S): a club with two pages, mostly in basketball, gets one. Waits for the owner's rules.
14. **T33 Home page (דף הבית)** (product, nice, M): at `/`, in place of the progress board (T158). Among the last things the owner wants (2026-12-29).
15. **T166 Live chatbot (צ'אטבוט חי)** (product, nice, L): the first steps of a chat that answers questions about Maccabi from our own data, with a hard limit on cost (D23; the model: O5; `planning/launch-phases.md`, phase 12). For the far future (the owner, 2026-12-30): after the site is live and T138.
16. **T173 List of all coaches (אנשי צוות)** (product, should, M): the menu's "אנשי צוות" and the coach page's grey breadcrumb "מאמנים" lead to it, a branch at a time; the owner, 2026-12-31: later, not with T135.
17. **T175 Player stats of an awarded game (סטטיסטיקה במשחק טכני)** (product, should, S): 9 games decided by a technical result were played, and we hold their player stats; the game page shows none, while the players' totals count them. The owner says whether the page shows them.
18. **T176 One top for the venue, competition and opponent pages (ראש עמוד משותף)** (tech, should, S): the health review of 2026-12-31: the venue's and the competition's tops are nearly one file, the one-game fact is written twice. At 320 a long score still breaks inside a number on `/basketball/venues/734` and `/basketball/opponents/533`; T134 fixed it only for competitions.
19. **T177 The speed check measures a late page again at the end** (tech, nice, S): `page-speed.mjs` measures it again at once, so one passing delay fails both tries (T143, T102). Late and "never got quiet" pages go last, and only the second result fails them.
