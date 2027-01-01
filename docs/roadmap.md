# Roadmap

7 to 12 open tasks; 22 from 2026-12-31, the owner's choice: a new task goes to Parked until there is room. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 10 finished tasks (the owner, 2026-12-30). Finished since the last: **0 of 10**. At the next: the minutes a pick again (T178: 60 before, the aim is 48). Last: with T182, 2027-01-01 (its findings: T188, T189, T190 and the notes of T136 and T183; the lines of `tasks/slowed.md` it read are moved to `tasks/done/`). The whole-repo review of 2026-12-28: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`; the owner's no: `roadmap/declined.md`.
- **Wide review** every 25 finished tasks (about 2 days), one of ten subjects (`wide-review` skill, T153). Finished since the last: **26 of 25, due** (T167, T80, T164, T161, T145, T156, T168, T143, T169, T160, T148, T135, T172, T134, T170, T174, T175 to T179, T171, T71, T180 to T182). Done this round: 2 (header and menu, 2026-12-30; one picked: T154), 3 (how we work, 2026-12-31, asked for by the owner; all picked: T167). Next: 1, speed.
- **Open owner decisions:** O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T188 | **Lighter small ticket pictures.** A weight limit for the small copies too, before T183 shows dozens on one page; a game with a ticket joins the speed check. Notes: `roadmap/T188.md`. | tech | should | S | open |
| 2 | T183 | **A season's tickets page (כרטיסי העונה).** Every ticket of a season by competition, its season card, the seasons before and after; tickets with no game too. Mockup first. Notes of T183 to T186: `roadmap/T183.md`. | product | should | M | open |
| 3 | T184 | **Tickets and season cards portal (כרטיסים ומנויים).** A branch at a time: the seasons with their counts, and the season cards; turns on the menu's item. | product | should | M | after T183 |
| 4 | T185 | **The collectibles tiles open the tickets.** On the season page to T183, with its season card counted; on the opponent page to a page of the tickets against that club. | product | should | S | after T183 |
| 5 | T186 | **Our own picture viewer (צפייה בתמונה).** A press on a ticket opens it over the page, to zoom and go to the next, in place of the bare file; mockup first. | product | should | M | open |
| 6 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 7 | T20 | **Icons (סמלים).** One set, the owner's choice; first in the game page's facts strip, in place of words. | product | should | S | after T45 |
| 8 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents; not the game search (T165). | product | should | S | open |
| 9 | T163 | **Review the game search's banner (באנר חיפוש המשחקים).** Its slides teach the search, unlike the other portals' photos: go over the words, the pictures and the example searches with the owner (2026-12-30). | product | should | S | open |
| 10 | T120 | **Wide tables on phones (טבלאות רחבות בנייד).** Decide with the owner, table by table, what a phone shows and what it drops, so a reader scrolls sideways less. | product | should | M | open |
| 11 | T89 | **Collectibles on the game page (פריטי אספנות בעמוד המשחק).** T182 shows the ticket; with T187 its block shows the posters, programmes and scarves too, and this one can go: ask the owner, with T40's questions. | product | should | S | open |
| 12 | T40 | **Media icons on the match cards (אייקוני מדיה).** An icon for each kind of item we hold (posters, tickets, programmes, scarves); the owner first confirms version 1 without links, at T89's questions. | product | should | M | open |
| 13 | T105 | **Real footnotes (הערות מהוויקי).** The wiki's own `<ref>`s in place of the sample notes on season, player and game pages. First: count them; with few, removing the samples may be the task. | product | should | M | open |
| 14 | T28 | **People: names, renames and the cross-sport merge.** Several names join by wiki page, a person in two sports gets one ID (D36). | tech | should | S | open |
| 15 | T54 | **Richer tiles (כרטיסים עשירים).** Richer variants of the song tile for the other portals; mockups first. | product | should | M | open: design C chosen |
| 16 | T67 | **Test site on a server (staging).** On its server (D18, D24), behind a login, updated from `main`. | tech | should | M | waits: Hetzner, Cloudflare accounts |
| 17 | T83 | **Found a mistake? (מצאתם טעות?).** A link at every page's foot to the wiki's contact form, naming the page. | product | should | S | after T67 |
| 18 | T63 | **Site usage and errors report (דוח שימוש ותקלות).** A private dashboard of pages, searches, clicks, errors; the owner picks which. | product | should | M | after T67 |

## Done

| ID | Task | Done on |
|---|---|---|
| T175 | Players, goals and points of the 9 technical results that were played; season links without the words | 2026-12-31 |
| T178 | Faster checks: one build in the gate and only the touched pages (40 to 46% less), long test runs on a built site, a second try on GitHub | 2026-12-31 |
| T176 | One top for the venue, competition and opponent pages; a long score breaks only after the colon on narrow phones | 2026-12-31 |
| T177 | The speed check measures a late page again after all the others | 2026-12-31 |
| T179 | The competitions list is checked like every page, on GitHub too | 2026-12-31 |
| T171 | One who played and coached: a card on each of the two pages leads to the other, with games, years and titles | 2027-01-01 |
| T71 | Wins, draws and losses in the top strip of five kinds of page open exactly those games in the game search | 2027-01-01 |
| T180 | The 37 season cards in our data, several a season possible; the date of the two tickets with no game | 2027-01-01 |
| T181 | The pictures of all tickets and season cards in our storage, 500 KB at most, each with a small copy; part of `/sync-live-wiki` | 2027-01-01 |
| T182 | The ticket on the game page: in the left margin of a wide window, else a row after the lineups; room for posters and programmes | 2027-01-01 |

Earlier tasks: git history; each decision row names its task.
