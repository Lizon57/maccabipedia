# Roadmap

7 to 12 open tasks; 22 from 2026-12-31, the owner's choice: a new task goes to Parked until there is room. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 10 finished tasks (the owner, 2026-12-30). Finished since the last: **6 of 10** (T168, T143, T169, T160, T148, T135). Last: with T156, 2026-12-31 (its findings: T169 and the notes of T136, T144, T165; the lines of `tasks/slowed.md` it read are moved to `tasks/done/`). The whole-repo review of 2026-12-28: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`; the owner's no: `roadmap/declined.md`.
- **Wide review** every 25 finished tasks (about 2 days), one of ten subjects (`wide-review` skill, T153). Finished since the last: **12 of 25** (T167, T80, T164, T161, T145, T156, T168, T143, T169, T160, T148, T135). Done this round: 2 (header and menu, 2026-12-30; one picked: T154), 3 (how we work, 2026-12-31, asked for by the owner; all picked: T167). Next: 1, speed.
- **Open owner decisions:** O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T134 | **Competition pages (מפעלים).** Maccabi's games, record, seasons and titles there, linked from games; a list page for the menu. | product | should | M | open |
| 2 | T171 | **A player who also coached (שחקן שהיה גם מאמן).** 27 people have both pages: one page with two parts, as on the wiki, or two that link; the owner picks from mockups. | product | should | M | open |
| 3 | T172 | **The Adriatic League games of 2002/03 (משחקי הליגה האדריאטית).** The wiki now has the full player stats of 28 basketball games where we hold only points: export that season's player rows again. | tech | should | S | open |
| 4 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 5 | T20 | **Icons (סמלים).** One set, the owner's choice; first in the game page's facts strip, in place of words. | product | should | S | after T45 |
| 6 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents; not the game search (T165). | product | should | S | open |
| 7 | T163 | **Review the game search's banner (באנר חיפוש המשחקים).** Its slides teach the search, unlike the other portals' photos: go over the words, the pictures and the example searches with the owner (2026-12-30). | product | should | S | open |
| 8 | T120 | **Wide tables on phones (טבלאות רחבות בנייד).** Decide with the owner, table by table, what a phone shows and what it drops, so a reader scrolls sideways less. | product | should | M | open |
| 9 | T89 | **Collectibles on the game page (פריטי אספנות בעמוד המשחק).** How many posters, tickets, programmes and scarves that game has, only the kinds it has. No export, pictures or links. The owner first says where it sits; ask T40's questions too. | product | should | S | open |
| 10 | T40 | **Media icons on the match cards (אייקוני מדיה).** An icon for each kind of item we hold (posters, tickets, programmes, scarves); the owner first confirms version 1 without links, at T89's questions. | product | should | M | open |
| 11 | T105 | **Real footnotes (הערות מהוויקי).** The wiki's own `<ref>`s in place of the sample notes on season, player and game pages. First: count them; with few, removing the samples may be the task. | product | should | M | open |
| 12 | T71 | **Numbers that open their list (מספר שפותח רשימה).** A count opens exactly those games. First the counts that the game search can already filter (wins, draws); a player's wins and clean sheets wait. | product | should | M | open |
| 13 | T28 | **People: names, renames and the cross-sport merge.** Several names join by wiki page, a person in two sports gets one ID (D36). | tech | should | S | open |
| 14 | T54 | **Richer tiles (כרטיסים עשירים).** Richer variants of the song tile for the other portals; mockups first. | product | should | M | open |
| 15 | T85 | **What is missing (מה חסר לנו).** A page per branch listing the seasons and games with no lineup, scorers or points, each linking to its game, for editors; its line on the board of `/`. | product | nice | M | open |
| 16 | T67 | **Test site on a server (staging).** On its server (D18, D24), behind a login, updated from `main`. | tech | should | M | waits: Hetzner, Cloudflare accounts |
| 17 | T83 | **Found a mistake? (מצאתם טעות?).** A link at every page's foot to the wiki's contact form, naming the page. | product | should | S | after T67 |
| 18 | T63 | **Site usage and errors report (דוח שימוש ותקלות).** A private dashboard of pages, searches, clicks, errors; the owner picks which. | product | should | M | after T67 |

## Done

| ID | Task | Done on |
|---|---|---|
| T164 | A lower banner on phones: half its height, centred words on a brighter photo | 2026-12-31 |
| T161 | Lists fit a phone held sideways; on paper no cut row or column, a cup's name with its cups | 2026-12-31 |
| T145 | One look for every filter, search field, list and order, chosen part by part; a sheet on phones | 2026-12-31 |
| T156 | One hover for each kind of part with a mouse; a click sinks and a section slides, as on a phone | 2026-12-31 |
| T168 | Page limits that catch a jump: 3 KB in one task, a cap for each page, GitHub counts | 2026-12-31 |
| T143 | A smaller card photo for phones on the seasons page: 30 KB in place of 62 | 2026-12-31 |
| T169 | One sheet for the legend too, one file of line icons, one header time; nothing the reader sees | 2026-12-31 |
| T160 | The contents list from a number of titles of its own on a phone and on a computer, 3 on both | 2026-12-31 |
| T148 | Venue pages: a place's details, record, leaders and games, in each branch; cards and games link to them | 2026-12-31 |
| T135 | Coach page: a head coach's games, record, seasons, titles and team totals, linked from seasons, games and players | 2026-12-31 |

Earlier tasks: git history; each decision row names its task.
