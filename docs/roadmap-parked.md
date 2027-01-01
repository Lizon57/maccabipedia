# Parked tasks

Candidates outside the open list of `roadmap.md`, in order: the first return when `/task-finish` refills it. In brackets: owner, need, effort. A task's measured facts, the owner's answers and what it waits for are in `roadmap/T<nn>.md`, when it has any.

1. **T165 Advanced game search (חיפוש משחקים מתקדם)** (product, should, L): many more filters than T13's ten, on a page or a screen of its own, so the simple one stays calm: exact dates and weekday, goals for and against, technical results, their coach, country, referee, crowd, up to two players and what they did in the game, kits, and games with a video or items (the wiki's form has most). The owner picks which (2026-12-30).
2. **T111 Richer banners on the trophy pages (באנרים עשירים לעמודי התארים)** (product, should, S): more detailed banners on the titles portal and the three cabinets. Waits for the owner's texts and pictures.
3. **T69 Collectible item pages (עמודי הפריטים)** (product, should, M): what a programme or scarf tile opens, for 100+ items (tickets and posters have their portals, D221, T193); mockups first. After T53 and the rights answer (T34, D27).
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
17. **T187 Pictures of programmes and scarves (תוכניות וצעיפים)** (product, should, S): sent to our storage as the tickets were (T181); the game page's block then shows them by itself (T182). Before T193, about 140 games had a poster, programme or scarf and no ticket. The owner first confirms the rights, as for the tickets. T89 goes with it; T40's questions are asked then. A portal of theirs is one more object in `lib/tickets/portals.ts` (T193): first make its `portal` argument required, as it falls back to tickets; a programme has several files.
18. **T189 Two unsteady tests** (tech, should, S): the search's 30 ms in `backend/tests/test_real_data.py` fails now and then beside a busy gate (0.1 s still catches a real jump), and `e2e/opponents.spec.ts` "a desktop: the column, and a choice brings the list's start back" passed only on GitHub's second try (2026-12-31). The 30 ms stopped T183's gate too; `e2e/songs.spec.ts` "shows twenty, then more at a press" failed once in two runs (2027-01-01).
19. **T190 Game pages with text at 200%** (tech, nice, S): 8px too wide at 390 in all four games tried on the real data, with a ticket or without, while `large-text` passes on the sample: find the element, fix it, add the case to the sample.
20. **T192 A lighter game search page** (tech, should, S): scripts and styles are 196.2 KB of its 200; T183, a new kind of page, added 8.3 by Next's grouping of the styles at every `requestCost` tried (9000 to 16500). Find what it loads and does not use.
