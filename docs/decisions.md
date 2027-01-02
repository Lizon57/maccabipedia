# Decisions

What was decided from D207 on, and the open questions. D1 to D206: `decisions-archive.md`, by number (`grep -n "| D65 |" docs/decisions-archive.md`), never whole.

**A choice earns a row only when all three hold:**

1. An option was rejected that someone may well propose again.
2. No test, type or lint rule can hold it.
3. It crosses more than one page or area.

A new dependency always gets one (`stack.md`). Otherwise it is one line where the reader of that code looks: a rule in `.claude/rules/`, the page's doc, or a comment beside the code. A row is one sentence each for what, why and rejected, at most 500 characters. Numbers go on from the last one and are never used twice; a replaced row shrinks to "Superseded by D<n>".

| ID | Decision | Why | Rejected |
|---|---|---|---|
| D207 | **"הצג הכל" of a list that scrolls inside is one way** (T116, T118, owner, 2026-12-30): the block keeps its height and there is no "הצג פחות". A table that grows (the season tables) keeps it. On a screen under 480px high (a phone held sideways) the box is no higher than the screen, so what is below moves up (T161, 2026-12-31) | The box loads, scrolls inside and keeps its height, so nothing moves and there is nothing to close | A closing button on every list |
| D208 | **A long list comes in one answer and is drawn 50 rows at a time** (T118, owner, 2026-12-30); none is cut on the server | Drawing was the wait; cutting saves up to 10 KB once and costs a wait per piece, failures mid-list, ties and Back across pieces, more addresses (D196) | Pieces from the API (ask again over about 30 KB gzipped; the long leagues: D217) |
| D209 | Superseded by D212 | | |
| D210 | **Two developers both work until all is built** (owner, 2026-12-30): when one hands over, the main session splits what is left again (`task` skill, step 4) | In T13 the back end was done 35 minutes before the page, and its developer waited | One split in the plan only |
| D211 | **CSS files are grouped by Next's `graph` option**, `requestCost` 13500 (T13; 10000 from T183 to T200): experimental, looked at in each Next upgrade | By default a new page's import order put 12 KB on every page. Now most pages are 1 to 9 KB lighter, first paint about 75 ms sooner on a slow phone, for 3 to 7 more files | One import order kept by hand (breaks with the next page); 40000 (portals 2 to 4 KB heavier); 10000 (a page over its requests); 15000 and up (over the caps, D223) |
| D212 | **A short check beside the review, the rest on GitHub** (T167, owner, 2026-12-31), for every task: `pnpm gate <spec>...`; the speed check: D218. A failure after the push is fixed at once | A full gate was 14 minutes, a sixth of a task. Cost: `main` may be red for some minutes | The full gate before every push |
| D213 | **No code review on S tasks** (T167, owner, 2026-12-31): the main session reads its own diff once against "Done when" | 7% of a task's time. Cost accepted: in the last four S picks a reviewer found six faults a reader would have met | Keeping it (what the report advised); a review of every few S tasks together |
| D214 | **Every filter's choices and every order are our own lists of links, no `<select>`** (T145, owner, 2026-12-31), from the shared parts (`pages/opponents.md`) | One chosen look, which a native open list cannot take; works without scripts and in a new tab | The browser's `<select>` (lighter, its keyboard and phone list free): a list of our own costs that work and a few KB |
| D215 | **One hover for each kind of part** (T156, owner, 2026-12-31): a card gets a frame, a row a yellow strip, a button a shade of its ground, a name its underline as before; a click sinks and a section slides, as on a phone | Every part had its own; light blue in a list now only means chosen | Chosen by trying: a card that lifts, a grey or light blue row, yellow buttons, a marker behind a name |
| D216 | Superseded by D223 | | |
| D217 | **A long league's games still come in one answer** (T134, owner, 2026-12-31), over D208's 30 KB line: football 54 KB gzipped, basketball 47, on a press | One behaviour for "הצג הכל" on every page | A link to the game search instead: a second mode in two shared blocks, and the search splits neutral and radius games |
| D218 | **The speed check runs at the health review only, and an unsteady test holds no task** (T178, owner, 2026-12-31): GitHub tries a failed browser test twice and lists it | 3 minutes a gate; most red runs were the tests' own fault. Cost: a slow page is found up to 10 tasks later | The speed check for each new page; fixing every unsteady test when first seen |
| D219 | **A count opens its games in the game search, on every page** (T71, owner, 2027-01-01), the season and opponent pages too, which hold all their games | One behaviour everywhere, and the reader can go on filtering there | Filtering the page's own list: a result filter to build on each page; no sign on the number (a phone has no hover) |
| D220 | **Two looks of a list tile, each portal's set by `tile` in `page-features.json`** (T54, owner, 2027-01-01): a white scoreboard for opponents, venues and competitions, posters only for songs; no biggest win in volleyball; no branch badge on songs for now | A look changes by one word of data | One look everywhere (design C of 2026-12-31); three other looks shown |
| D221 | **One tickets portal, `/tickets`** (T183, owner, 2027-01-01): season and club tiles open it filtered; a poster tile's words are in two columns everywhere, the result with (נ), (ת) or (ה). Changes D168 (the tickets tile counts season cards) and D220 (the poster) | One place, as the songs' tile | A page a season and a page a club; three rows of words |
| D222 | **A press on a ticket in the portal opens our viewer** (T186, owner, 2027-01-01), a framed window over the dimmed page with a button to the game, not the game's page. Changes D221 | The reader sees the ticket whole and goes on to the next without leaving | A dark full window; one with a strip of small tickets |
| D223 | **A page's scripts and styles have a cap, and nothing else** (owner, 2027-01-02): `page-weight.mjs`; no limit on a task's growth, no record of the last weights, no table of exceptions. GitHub counts KB and requests of the real pages on every push | Each jump of 3 KB was allowed by hand, seven times, and the allowances outlived their tasks; the cap is what a reader feels | D216's jump rule beside the cap; a limit 5% over the measured (stopped normal features) |
| D224 | **The web server uses a kept answer only when the API fails** (owner, 2027-01-02; changes D132): with the API up every page asks it | The API keeps its own finished answers (D196), so the 10 minutes here saved little and needed a version and an age on each entry | Two caches over the same data; dropping this one too (pages would fall with the API) |
| D225 | **Pages of one kind have the same filters: name, values, order** (T144, owner, 2027-01-02): four open at most (the game search five), the rest under "עוד סינונים"; yes/no filters join into one; up to 40 rows: one row of filters beside the branch; hard questions on games only in the game search | The owner picked 259 filters and orders on 17 pages, then asked for fewer and the same: 115 | Each page's own filters; none on the competitions list (T134) |

## Open

| ID | Question | Options / note |
|---|---|---|
| O1 | Where do collection definitions live? | Python (Pydantic, generating tables, API and TS types) or TypeScript (nearer the pages) |
| O3 | Public read API | Open with a rate limit, or a free API key |
| O5 | Chatbot production model | Measured on the eval set before the chatbot launches |
| O6 | Embeddings vendor | After launch, when vectors are added |
