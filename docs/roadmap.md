# Roadmap

7 to 12 open tasks. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 10 finished tasks (the owner, 2026-12-30). Finished since the last: **9 of 10** (T155, T55, T157, T149, T110, T117, T119, T158, T159). Last: with T154, 2026-12-30 (its findings went into T155 and the notes of T149, T116, T118, T81 and T117). The whole-repo review of 2026-12-28 is done (T121 to T133, T140); its findings: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`; the owner's no: `roadmap/declined.md`.
- **Wide review** every 25 finished tasks (about 2 days), one of ten subjects (`wide-review` skill, T153). Finished since the last: **11 of 25** (T153 to T155, T55, T157, T149, T110, T117, T119, T158, T159). Done this round: 2 (header and menu, 2026-12-30; one picked: T154). Next: 1, speed.
- **Open owner decisions:** O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T160 | **Page features by device (פיצ'רים לפי מכשיר).** Overrides in T159's file: the contents list from 3 titles on a phone and from 5 on a computer. Today every number is 1: the owner gives the new ones. | tech | should | S | open |
| 2 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 3 | T13 | **Game search (חיפוש משחקים).** T31's cards, filtered by branch, season, competition, opponent, home / away, result and official, with count and record; the menu's "חיפוש משחק". A paged endpoint; its line on the board of `/`. | product | should | M | open |
| 4 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents. | product | should | S | open |
| 5 | T116 | **Opponent games in two steps ("כל המשחקים" בשני שלבים).** An opponent page loads with 10 games, and "הצג הכל" brings the rest, so the page is lighter. | tech | should | M | open |
| 6 | T120 | **Wide tables on phones (טבלאות רחבות בנייד).** Decide with the owner, table by table, what a phone shows and what it drops, so a reader scrolls sideways less. | product | should | M | open |
| 7 | T80 | **External articles (כתבות חיצוניות).** Links to articles on the season page, basketball only for now: 63 seasons, already in the raw data; football comes with T81's export. | product | should | S | open |
| 8 | T89 | **Collectibles on the game page (פריטי אספנות בעמוד המשחק).** How many posters, tickets, programmes and scarves that game has, only the kinds it has. No export, pictures or links. | product | should | S | open |
| 9 | T40 | **Media icons on the match cards (אייקוני מדיה).** An icon per kind of media the wiki has, from T57's stored items; the owner first confirms version 1 without links. With T89's questions. | product | should | M | open |
| 10 | T156 | **Hovers with a mouse (ריחוף עם עכבר).** One set for every hover and what moves on a desktop, chosen with the owner at a computer, where it can be felt (2026-12-30). Before T145. | product | should | S | open |
| 11 | T145 | **The look of filters and drop-downs (עיצוב הסינון והתפריטים הנפתחים).** One design for the filter panel, drop-downs, search boxes, chips and the order, on every page that has them, the game search (T13) too; mockups first. After T156 and T144. | product | should | M | open |
| 12 | T85 | **What is missing (מה חסר לנו).** A page per branch listing the seasons and games with no lineup, scorers or points, each linking to its game, for editors; its line on the board of `/`. | product | nice | M | open |

## Done

| ID | Task | Done on |
|---|---|---|
| T154 | The phone's menu opens whole | 2026-12-30 |
| T155 | Page weight checked first, with its room | 2026-12-30 |
| T55 | Presses on a phone: what is pressed sinks, what opens slides | 2026-12-30 |
| T157 | Faster tasks: no waiting for the pictures' answer, a shorter second gate | 2026-12-30 |
| T149 | One definition per filter of the portals | 2026-12-30 |
| T110 | Our icon on a phone's home screen, a picture on a shared link | 2026-12-30 |
| T117 | Every section alone in its row folds | 2026-12-30 |
| T119 | A contents list by kind of page, on all its pages | 2026-12-30 |
| T158 | The home page is a progress board: what each kind of page has and lacks | 2026-12-30 |
| T159 | Page features in one JSON: the contents list, on or off, from how many titles | 2026-12-30 |

Earlier tasks: git history; each decision row names its task.
