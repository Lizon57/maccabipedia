# Roadmap

7 to 12 open tasks; 22 from 2026-12-31, the owner's choice: a new task goes to Parked until there is room. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 10 finished tasks (the owner, 2026-12-30). Finished since the last: **2 of 10** (T168, T143). Last: with T156, 2026-12-31 (its findings: T169 and the notes of T136, T144, T165; the lines of `tasks/slowed.md` it read are moved to `tasks/done/`). The whole-repo review of 2026-12-28: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`; the owner's no: `roadmap/declined.md`.
- **Wide review** every 25 finished tasks (about 2 days), one of ten subjects (`wide-review` skill, T153). Finished since the last: **8 of 25** (T167, T80, T164, T161, T145, T156, T168, T143). Done this round: 2 (header and menu, 2026-12-30; one picked: T154), 3 (how we work, 2026-12-31, asked for by the owner; all picked: T167). Next: 1, speed.
- **Open owner decisions:** O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T169 | **One sheet, one place for icons, one header time.** The legend takes `ui/sheet` instead of its own copy, shared icons move from `shell/` to `ui/`, the header's 0.2 s (written in four files) becomes a token. Nothing the reader sees changes. | tech | nice | S | open |
| 2 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 3 | T20 | **Icons (סמלים).** One set, the owner's choice; first in the game page's facts strip, in place of words. | product | should | S | after T45, T169 |
| 4 | T160 | **Page features by device (פיצ'רים לפי מכשיר).** Overrides in T159's file: the contents list from 3 titles on a phone and from 5 on a computer. Today every number is 1: the owner gives the new ones. | tech | should | S | open |
| 5 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents; not the game search (T165). | product | should | S | open |
| 6 | T163 | **Review the game search's banner (באנר חיפוש המשחקים).** Its slides teach the search, unlike the other portals' photos: go over the words, the pictures and the example searches with the owner (2026-12-30). | product | should | S | open |
| 7 | T120 | **Wide tables on phones (טבלאות רחבות בנייד).** Decide with the owner, table by table, what a phone shows and what it drops, so a reader scrolls sideways less. | product | should | M | open |
| 8 | T89 | **Collectibles on the game page (פריטי אספנות בעמוד המשחק).** How many posters, tickets, programmes and scarves that game has, only the kinds it has. No export, pictures or links. The owner first says where it sits; ask T40's questions too. | product | should | S | open |
| 9 | T40 | **Media icons on the match cards (אייקוני מדיה).** An icon for each kind of item we hold (posters, tickets, programmes, scarves); the owner first confirms version 1 without links, at T89's questions. | product | should | M | open |
| 10 | T105 | **Real footnotes (הערות מהוויקי).** The wiki's own `<ref>`s in place of the sample notes on season, player and game pages. First: count them; with few, removing the samples may be the task. | product | should | M | open |
| 11 | T71 | **Numbers that open their list (מספר שפותח רשימה).** A count opens exactly those games. First the counts that the game search can already filter (wins, draws); a player's wins and clean sheets wait. | product | should | M | open |
| 12 | T28 | **People: names, renames and the cross-sport merge.** Several names join by wiki page, a person in two sports gets one ID (D36). | tech | should | S | open |
| 13 | T148 | **Venue pages (עמוד מתקן).** A place's details, Maccabi's record and games there; the portal's cards (T146) and the games then link to it. | product | should | M | open |
| 14 | T135 | **Coach page (עמוד מאמן).** A head coach's games, record, seasons, titles; one page or two for a player-coach? | product | should | M | open |
| 15 | T134 | **Competition pages (מפעלים).** Maccabi's games, record, seasons and titles there, linked from games; a list page for the menu. | product | should | M | open |
| 16 | T54 | **Richer tiles (כרטיסים עשירים).** Richer variants of the song tile for the other portals; mockups first. | product | should | M | open |
| 17 | T85 | **What is missing (מה חסר לנו).** A page per branch listing the seasons and games with no lineup, scorers or points, each linking to its game, for editors; its line on the board of `/`. | product | nice | M | open |
| 18 | T67 | **Test site on a server (staging).** On its server (D18, D24), behind a login, updated from `main`. | tech | should | M | waits: Hetzner, Cloudflare accounts |
| 19 | T83 | **Found a mistake? (מצאתם טעות?).** A link at every page's foot to the wiki's contact form, naming the page. | product | should | S | after T67 |
| 20 | T63 | **Site usage and errors report (דוח שימוש ותקלות).** A private dashboard of pages, searches, clicks, errors; the owner picks which. | product | should | M | after T67 |

## Done

| ID | Task | Done on |
|---|---|---|
| T147 | One name for a place in every branch, the build split | 2026-12-30 |
| T13 | Game search: a sentence with ten filters, a banner that explains it | 2026-12-31 |
| T167 | Tasks in a third less time: a short gate, two standing servers, no review on S | 2026-12-31 |
| T80 | External articles at the end of the season page, basketball: title, site, a new tab | 2026-12-31 |
| T164 | A lower banner on phones: half its height, centred words on a brighter photo | 2026-12-31 |
| T161 | Lists fit a phone held sideways; on paper no cut row or column, a cup's name with its cups | 2026-12-31 |
| T145 | One look for every filter, search field, list and order, chosen part by part; a sheet on phones | 2026-12-31 |
| T156 | One hover for each kind of part with a mouse; a click sinks and a section slides, as on a phone | 2026-12-31 |
| T168 | Page limits that catch a jump: 3 KB in one task, a cap for each page, GitHub counts | 2026-12-31 |
| T143 | A smaller card photo for phones on the seasons page: 30 KB in place of 62 | 2026-12-31 |

Earlier tasks: git history; each decision row names its task.
