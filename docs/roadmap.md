# Roadmap

7 to 12 open tasks; 22 from 2026-12-31, the owner's choice: a new task goes to Parked until there is room. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 10 finished tasks (the owner, 2026-12-30). Finished since the last: **7 of 10**. At the next: the minutes a pick again (T178: 60 before, the aim is 48). Last: with T182, 2027-01-01 (its findings: T188, T189, T190 and the notes of T136; the lines of `tasks/slowed.md` it read are moved to `tasks/done/`). The whole-repo review of 2026-12-28: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`; the owner's no: `roadmap/declined.md`.
- **Wide review** every 25 finished tasks (about 2 days), one of ten subjects (`wide-review` skill, T153). Finished since the last: **7 of 25** (T188, T191, T54, T183, T186, T193, T194). Done this round: 1 (speed, 2027-01-01), 2 (header and menu, 2026-12-30; one picked: T154), 3 (how we work, 2026-12-31, asked for by the owner; all picked: T167). Next: 4, a reader's questions.
- **Open owner decisions:** O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 2 | T20 | **Icons (סמלים).** One set, the owner's choice; first in the game page's facts strip, in place of words. | product | should | S | after T45 |
| 3 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents; not the game search (T165). | product | should | S | open |
| 4 | T163 | **Review the game search's banner (באנר חיפוש המשחקים).** Its slides teach the search, unlike the other portals' photos: go over the words, the pictures and the example searches with the owner (2026-12-30). | product | should | S | open |
| 5 | T120 | **Wide tables on phones (טבלאות רחבות בנייד).** Decide with the owner, table by table, what a phone shows and what it drops, so a reader scrolls sideways less. | product | should | M | open |
| 6 | T89 | **Collectibles on the game page (פריטי אספנות בעמוד המשחק).** The block shows the ticket (T182) and the poster (T193); with T187 the programmes and scarves too, and this one goes (the owner, 2027-01-01). | product | should | S | open |
| 7 | T40 | **Media icons on the match cards (אייקוני מדיה).** An icon for each kind of item we hold (posters, tickets, programmes, scarves); the owner first confirms version 1 without links, at T89's questions. | product | should | M | open |
| 8 | T105 | **Real footnotes (הערות מהוויקי).** The wiki's own `<ref>`s in place of the sample notes on season, player and game pages. First: count them; with few, removing the samples may be the task. | product | should | M | open |
| 9 | T28 | **People: names, renames and the cross-sport merge.** Several names join by wiki page, a person in two sports gets one ID (D36). | tech | should | S | open |
| 10 | T67 | **Test site on a server (staging).** On its server (D18, D24), behind a login, updated from `main`. | tech | should | M | waits: Hetzner, Cloudflare accounts |
| 11 | T83 | **Found a mistake? (מצאתם טעות?).** A link at every page's foot to the wiki's contact form, naming the page. | product | should | S | after T67 |
| 12 | T63 | **Site usage and errors report (דוח שימוש ותקלות).** A private dashboard of pages, searches, clicks, errors; the owner picks which. | product | should | M | after T67 |

## Done

| ID | Task | Done on |
|---|---|---|
| T180 | The 37 season cards in our data, several a season possible; the date of the two tickets with no game | 2027-01-01 |
| T181 | The pictures of all tickets and season cards in our storage, 500 KB at most, each with a small copy; part of `/sync-live-wiki` | 2027-01-01 |
| T182 | The ticket on the game page: in the left margin of a wide window, else a row after the lineups; room for posters and programmes | 2027-01-01 |
| T188 | Long lists load photos only within half a screen: half as many at opening on a phone; a game with a ticket in the speed check | 2027-01-01 |
| T191 | One simple structure for the page settings file: page, feature, value or "off", with a schema the editor reads | 2027-01-01 |
| T54 | Richer tiles in two looks, each portal's set in the settings file: a white scoreboard for opponents, venues and competitions, posters for songs | 2027-01-01 |
| T183 | The tickets portal: every ticket and season card of the three branches, opened filtered by the season and opponent tiles; poster tiles in two columns (with T184, T185) | 2027-01-01 |
| T186 | Our own picture viewer: a press on a ticket opens it over the page, with zoom, swipe and the next one; on the game page and in the tickets portal | 2027-01-01 |
| T193 | The posters portal: all 314 posters with the tickets' filters, tiles and viewer, one code for both; their pictures in our storage, and on their games' pages | 2027-01-01 |
| T194 | The library: the wiki's 29 books and 2 films on `/library`, each with a page in the look of the profile pages; their covers in our storage | 2027-01-02 |

Earlier tasks: git history; each decision row names its task.
