# Decisions

What was decided from D201 on, and the open questions. D1 to D200: `decisions-archive.md`, by number (`grep -n "| D65 |" docs/decisions-archive.md`), never whole.

**A choice earns a row only when all three hold:**

1. An option was rejected that someone may well propose again.
2. No test, type or lint rule can hold it.
3. It crosses more than one page or area.

A new dependency always gets one (`stack.md`). Otherwise it is one line where the reader of that code looks: a rule in `.claude/rules/`, the page's doc, or a comment beside the code. A row is one sentence each for what, why and rejected, at most 500 characters. Numbers go on from the last one and are never used twice; a replaced row shrinks to "Superseded by D<n>".

| ID | Decision | Why | Rejected |
|---|---|---|---|
| D201 | **One look for every tab list, set by width** (T114, owner, 2026-12-29): under 48rem a framed blue-yellow strip, from 48rem flat on a grey track | One block for one thing; phones and the desktop need different weight | A look chosen per tab list (pills, bar, strip); the strip on the desktop too |
| D202 | **The trophy cabinets and "שיאני התארים" are light** (T112, owner, 2026-12-29): a white case, blue shelves and bar, on the players portal too; silver cups are darker on every page to stand on white. Replaces the dark look of D193 | Light like the rest of the site | A pale blue case; a dark case on a light page |
| D203 | **A shorter cabinet, the usual bar** (T108, T113, owner, 2026-12-29): on phones only, a line per competition opens its shelf; the cabinet and "שיאני התארים" take the site's section bar; three-title seasons show cup icons, names for screen readers only | A phone had every cup above the players; one block for one thing; names wrapped and got too high | Two other mockups of the short cabinet; folding on the desktop; names beside the cups |
| D204 | **A season's squad and leaders go to the browser as small data** (T150, 2026-12-30), amending D167: only heavy pages' first visit may not get heavier; the lightest seasons pay up to 1.2 KB, once | Half the page was Next's second copy; the heaviest lost 2.6 KB, nothing late | The tiles' drawings as a cached file (largest paint 1.7 s, was 1.1) or a client block (2.6 KB more script); lists that come on opening |
| D205 | **A press sinks** (T55, owner, 2026-12-30): what is pressed sinks and comes back, and buttons have 16px at their sides (song filters and decade tiles: T145); the mouse is D215. Every `:hover` is in `@media (hover: hover)` | The owner chose it on a phone, of four options; a hover outside the query stays on after a tap | The other three options shown; the same motion for a mouse, decided without a computer |
| D206 | **The work does not wait for the answer to the pictures** (T157, owner, 2026-12-30): the review and the gate start when they are sent (D212); only a question that decides what is built waits | In 3 of 10 tasks the owner said "go" with no change, and 11 to 24 minutes of checks started only then. Cost: a wasted run when a change is asked for | Waiting, as before |
| D207 | **"הצג הכל" of a list that scrolls inside is one way** (T116, T118, owner, 2026-12-30): the block keeps its height and there is no "הצג פחות". A table that grows (the season tables) keeps it. On a screen under 480px high (a phone held sideways) the box is no higher than the screen, so what is below moves up (T161, 2026-12-31) | The box loads, scrolls inside and keeps its height, so nothing moves and there is nothing to close | A closing button on every list |
| D208 | **A long list comes in one answer and is drawn 50 rows at a time** (T118, owner, 2026-12-30); none is cut on the server | Drawing was the wait; cutting saves up to 10 KB once and costs a wait per piece, failures mid-list, ties and Back across pieces, more addresses (D196) | Pieces from the API (ask again over about 30 KB gzipped; the long leagues: D217) |
| D209 | Superseded by D212 | | |
| D210 | **Two developers both work until all is built** (owner, 2026-12-30): when one hands over, the main session splits what is left again (`task` skill, step 4) | In T13 the back end was done 35 minutes before the page, and its developer waited | One split in the plan only |
| D211 | **CSS files are grouped by Next's `graph` option**, `requestCost` 13500 (T13; 15000 until T134): experimental, looked at in each Next upgrade | By default a new page's import order put 12 KB on every page. Now most pages are 1 to 9 KB lighter, first paint about 75 ms sooner on a slow phone, for 3 to 7 more small files | One import order kept by hand (breaks with the next page); 40000 (as fast, portals 2 to 4 KB heavier); 8000 to 12000 (no lighter for all, T145) |
| D212 | **A short check beside the review, the rest on GitHub** (T167, owner, 2026-12-31), for every task: `pnpm gate <spec>...`; the speed check: D218. A failure after the push is fixed at once | A full gate was 14 minutes, a sixth of a task. Cost: `main` may be red for some minutes | The full gate before every push |
| D213 | **No code review on S tasks** (T167, owner, 2026-12-31): the main session reads its own diff once against "Done when" | 7% of a task's time. Cost accepted: in the last four S picks a reviewer found six faults a reader would have met | Keeping it (what the report advised); a review of every few S tasks together |
| D214 | **Every filter's choices and every order are our own lists of links, no `<select>`** (T145, owner, 2026-12-31), from the shared parts (`pages/opponents.md`) | One chosen look, which a native open list cannot take; works without scripts and in a new tab | The browser's `<select>` (lighter, its keyboard and phone list free): a list of our own costs that work and a few KB |
| D215 | **One hover for each kind of part** (T156, owner, 2026-12-31): a card gets a frame, a row a yellow strip, a button a shade of its ground, a name its underline as before; a click sinks and a section slides, as on a phone | Every part had its own; light blue in a list now only means chosen | Chosen by trying: a card that lifts, a grey or light blue row, yellow buttons, a marker behind a name |
| D216 | **A page's scripts and styles may grow by less than 3 KB in a task, up to a cap of its own** (T168, owner, 2026-12-31): `page-weight.mjs`; the KB of the last commit are in `page-record.json`, written by the gate. GitHub counts KB and requests of the real pages on every push | Limits 5% over the measured stopped normal features: 8 of 15 kinds of page had 1 KB or less left | Raising each limit by hand; a cap alone (a jump passes unseen) |
| D217 | **A long league's games still come in one answer** (T134, owner, 2026-12-31), over D208's 30 KB line: football 54 KB gzipped, basketball 47, on a press | One behaviour for "הצג הכל" on every page | A link to the game search instead: a second mode in two shared blocks, and the search splits neutral and radius games |
| D218 | **The speed check runs at the health review only, and an unsteady test holds no task** (T178, owner, 2026-12-31): GitHub tries a failed browser test twice and lists it | 3 minutes a gate; most red runs were the tests' own fault. Cost: a slow page is found up to 10 tasks later | The speed check for each new page; fixing every unsteady test when first seen |

## Open

| ID | Question | Options / note |
|---|---|---|
| O1 | Where do collection definitions live? | Python (Pydantic, generating tables, API and TS types) or TypeScript (nearer the pages) |
| O3 | Public read API | Open with a rate limit, or a free API key |
| O5 | Chatbot production model | Measured on the eval set before the chatbot launches |
| O6 | Embeddings vendor | After launch, when vectors are added |
