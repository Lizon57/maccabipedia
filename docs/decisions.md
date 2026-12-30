# Decisions

What was decided from D195 on, and the open questions. D1 to D194: `decisions-archive.md`, by number (`grep -n "| D65 |" docs/decisions-archive.md`), never whole.

**A choice earns a row only when all three hold:**

1. An option was rejected that someone may well propose again.
2. No test, type or lint rule can hold it.
3. It crosses more than one page or area.

A new dependency always gets one (`stack.md`). Otherwise it is one line where the reader of that code looks: a rule in `.claude/rules/`, the page's doc, or a comment beside the code. A row is one sentence each for what, why and rejected, at most 500 characters. Numbers go on from the last one and are never used twice; a replaced row shrinks to "Superseded by D<n>".

| ID | Decision | Why | Rejected |
|---|---|---|---|
| D195 | **What an agent is given to read** (T123, owner, 2026-12-28): a short `CLAUDE.md` for everyone; rules in `.claude/rules/`, loaded by the path of the file that is opened; the workflow is a skill; D1 to D194 are an archive | 26 KB of rules reached every agent, mostly about code its task does not touch; most new rows were one page's choice | One big rules file; a skill per kind of rule (nobody calls it in the middle of a build); deleting old rows (code cites 53 of them) |
| D196 | **The API keeps its finished answers in memory** (T124, 2026-12-28): 64 MB of bytes by address, for as long as their data is loaded; 16 pages at once 450 to 40 ms | One process builds one answer at a time, and the web server's kept answers (D132) are per server and lost at its restart. D183 stays: an answer cache does not help a first visit | More API processes (310 MB each); a separate cache server (one more thing to run); `data_version` as the `ETag` |
| D197 | **Postgres answers with rows, and the Python rules stay the only rules** (T132, 2026-12-29): a Postgres store fills `Records` | A result needs awarded games and shoot-outs, every number counts official games only: `domain/` has these once | SQL views for the read side (`planning/schema/06_read_side.sql`): the same rules written twice and kept equal by hand |
| D198 | **Pictures live in a private R2 bucket behind our own Worker** (T53, owner, 2026-12-29): it serves them and resizes banner photos, and is deployed by Cloudflare's REST API; no copy in the repo (`pictures.md`). Replaces D21, and the place in D130 and D136 | Hundreds of photos are too many for a public repo | Sizes made ahead with Pillow; a public bucket; Wrangler (a large dependency for about 60 lines of `fetch`) |
| D199 | **The first sync with the wiki, pictures only** (T141, owner, 2026-12-29): the owner's `/sync-live-wiki` brings player and squad photos; data still comes by export (D51). A synced photo keeps its name, and `?v=` carries its sha1 (`pictures.md`), an exception to D158 | Photos change on the wiki; a stable name keeps one object a player, and a new `v` passes the 30-day cache | A sync of the data too; a new name per change; listing photos by hand |
| D200 | **Maccabi's home for a season** (T146, owner, 2026-12-29): the place of at least 75% of its league home games with a known place, when at least half of them have one; the sport's newest season is not counted (`domain/homes.py`). The number of home seasons is not shown | The owner: only a place that was home for a whole season; half of basketball's games have no known place | Any place with home games; cup and European games too (few, often moved) |
| D201 | **One look for every tab list, set by width** (T114, owner, 2026-12-29): under 48rem a framed blue-yellow strip, from 48rem flat on a grey track | One block for one thing; phones and the desktop need different weight | A look chosen per tab list (pills, bar, strip); the strip on the desktop too |
| D202 | **The trophy cabinets and "שיאני התארים" are light** (T112, owner, 2026-12-29): a white case, blue shelves and bar, on the players portal too; silver cups are darker on every page to stand on white. Replaces the dark look of D193 | Light like the rest of the site | A pale blue case; a dark case on a light page |
| D203 | **A shorter cabinet, the usual bar** (T108, T113, owner, 2026-12-29): on phones only, a line per competition opens its shelf; the cabinet and "שיאני התארים" take the site's section bar; three-title seasons show cup icons, names for screen readers only | A phone had every cup above the players; one block for one thing; names wrapped and got too high | Two other mockups of the short cabinet; folding on the desktop; names beside the cups |
| D204 | **A season's squad and leaders go to the browser as small data** (T150, 2026-12-30), amending D167: only heavy pages' first visit may not get heavier; the lightest seasons pay up to 1.2 KB, once | Half the page was Next's second copy; the heaviest lost 2.6 KB, nothing late | The tiles' drawings as a cached file (largest paint 1.7 s, was 1.1) or a client block (2.6 KB more script); lists that come on opening |
| D205 | **A press sinks** (T55, owner, 2026-12-30): on touch screens what is pressed sinks and comes back, and buttons have 16px at their sides (song filters and decade tiles: T145); the mouse is T156. Every `:hover` is in `@media (hover: hover)` | The owner chose it on a phone, of four options; a hover outside the query stays on after a tap | The other three options shown; the same motion for a mouse, decided without a computer |
| D206 | **The work does not wait for the answer to the pictures** (T157, owner, 2026-12-30), changing the `task` skill: the review starts when they are sent, then the gate; only a question that decides what is built waits | In 3 of 10 tasks the owner said "go" with no change, and 11 to 24 minutes of checks started only then. Cost: a wasted run when a change is asked for | Waiting, as before; the gate beside the review (its fixes stopped it: T123) |
| D207 | **"הצג הכל" of a list that scrolls inside is one way** (T116, T118, owner, 2026-12-30): the block keeps its height and there is no "הצג פחות". A table that grows (the season tables) keeps it | The box loads, scrolls inside and keeps its height, so nothing moves and there is nothing to close | A closing button on every list |
| D208 | **A long list comes in one answer and is drawn 50 rows at a time** (T118, owner, 2026-12-30); none is cut on the server | Drawing was the wait; cutting saves up to 10 KB once and costs a wait per piece, failures mid-list, ties and Back across pieces, more addresses (D196) | Pieces from the API (ask again over about 30 KB gzipped) |
| D209 | **An S task runs only its own browser tests here** (owner, 2026-12-30): `pnpm gate --small <spec>...`; GitHub runs them all after the push, and a failure there is fixed at once | They are over 8 of the gate's 14 minutes, more than most S tasks take to build | All of them before every push (safer, but the checks cost more than the work); fewer tests for M and L too |

## Open

| ID | Question | Options / note |
|---|---|---|
| O1 | Where do collection definitions live? | Python (Pydantic, generating tables, API and TS types) or TypeScript (nearer the pages) |
| O3 | Public read API | Open with a rate limit, or a free API key |
| O5 | Chatbot production model | Measured on the eval set before the chatbot launches |
| O6 | Embeddings vendor | After launch, when vectors are added |
