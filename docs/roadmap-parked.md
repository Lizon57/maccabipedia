# Parked tasks

Candidates outside the open list of `roadmap.md`, in order: the first return when `/task-finish` refills it. In brackets: owner, need, effort. A task's measured facts, the owner's answers and what it waits for are in `roadmap/T<nn>.md`, when it has any.

1. **T201 One home for the filters (`lib/filters/`)** (tech, should, S): the parts of the filters in one folder, one "when", one address rule, one row with its "ניקוי". **Before T198**, which would copy them again.
2. **T198 The same filters for songs, tickets, posters and the library (סינונים אחידים: אוספים)** (product, should, M): the third kind of page of D225.
3. **T199 The same filters for the lists of games inside pages (סינונים אחידים: רשימות משחקים)** (product, should, M): the fourth kind of D225.
4. **T165 Advanced game search (חיפוש משחקים מתקדם)** (product, should, L): many more filters than T13's ten, on a page or a screen of its own, so the simple one stays calm: exact dates and weekday, goals for and against, technical results, their coach, country, referee, crowd, up to two players and what they did in the game, kits, and games with a video or items (the wiki's form has most). The owner picks which (2026-12-30).
5. **T111 Richer banners on the trophy pages (באנרים עשירים לעמודי התארים)** (product, should, S): more detailed banners on the titles portal and the three cabinets. Waits for the owner's texts and pictures.
6. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a programme or scarf tile opens, for 100+ items (tickets and posters have their portals, D221, T193); mockups first. After T53 and the rights answer (T34, D27).
7. **T34 Coach and team photos** (product, should, M): on the season page; first settles the rights (D27).
8. **T136 Postgres store** (tech, should, L): along `docs/planning/schema/`, passing the store contract tests (D65, D134); waits until something needs it (D101).
9. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): a wiki page title to the new URL, for one 301 per old page (D16); near launch.
10. **T16 Site footer (פוטר)** (product, nice, S): the footer approved in T06 (`tasks/done/T06-site-shell.md`).
11. **T137 Sports filter** (product, nice, M): header chips as toggles that shape the menus, with the branch marked in the phone menu (T154). The owner wants it (2026-12-30).
12. **T138 Site search** (product, should, L): turns on the header search.
13. **T139 Shell emphasis font** (product, nice, S): for the header and menu, the owner's choice (D73).
14. **T109 A title added to or taken from one player (תיקון תואר לשחקן)** (product, should, S): an editor corrects who won a title. Waits for content editing on the new site.
15. **T195 What a picture shows in its middle (מיקוד התמונה)** (product, should, M): each picture cut by a tile, a banner or a card gets a focus point, kept with its data, so that the important part is always seen; later an editor sets it by eye, looking at the real cuts. First for library covers, tickets and posters; today only player and squad photos have a `position`, by hand. The owner, 2027-01-01, with T194. Waits for content editing on the new site.
16. **T81 The season's story (סיכום העונה)** (product, should, M): the opening of the wiki's own season summary on the season page, for the 58 seasons that have one. Waits for the free text system (the owner, 2026-12-30).
17. **T101 One page per club (עמוד אחד לכל יריבה)** (tech, should, S): a club with two pages, mostly in basketball, gets one. Waits for the owner's rules.
18. **T33 Home page (דף הבית)** (product, nice, M): at `/`, in place of the progress board (T158). Among the last things the owner wants (2026-12-29).
19. **T166 Live chatbot (צ'אטבוט חי)** (product, nice, L): the first steps of a chat that answers questions about Maccabi from our own data, with a hard limit on cost (D23; the model: O5; `planning/launch-phases.md`, phase 12). For the far future (the owner, 2026-12-30): after the site is live and T138.
20. **T173 List of all coaches (אנשי צוות)** (product, should, M): the menu's "אנשי צוות" and the coach page's grey breadcrumb "מאמנים" lead to it, a branch at a time; the owner, 2026-12-31: later, not with T135.
21. **T187 Pictures of programmes and scarves (תוכניות וצעיפים)** (product, should, S): sent to our storage as the tickets were (T181); the game page's block then shows them by itself (T182). Before T193, about 140 games had a poster, programme or scarf and no ticket. The owner first confirms the rights, as for the tickets. T89 goes with it; T40's questions are asked then. A portal of theirs is one more object in `lib/tickets/portals.ts` (T193): first make its `portal` argument required, as it falls back to tickets; a programme has several files.
