# Roadmap

7 to 12 open tasks. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 10 finished tasks (the owner, 2026-12-30). Finished since the last: **7 of 10** (T155, T55, T157, T149, T110, T117, T119). Last: with T154, 2026-12-30 (its findings went into T155 and the notes of T149, T116, T118, T81 and T117). The whole-repo review of 2026-12-28 is done (T121 to T133, T140); its findings: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`; the owner's no: `roadmap/declined.md`.
- **Wide review** every 25 finished tasks (about 2 days), one of ten subjects (`wide-review` skill, T153). Finished since the last: **9 of 25** (T153 to T155, T55, T157, T149, T110, T117, T119). Done this round: 2 (header and menu, 2026-12-30; one picked: T154). Next: 1, speed.
- **Open owner decisions:** O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T158 | **The home page as a progress board (לוח התקדמות).** For now `/` links to every kind of page built so far, a random page of it and its portal (e.g. opponents), so the owner can go over the pages from time to time and see what one lacks (a contents list). Only pages that exist; a new kind of page joins when it is built. | product | should | S | open |
| 2 | T159 | **Page features in one JSON (מנגנון פיצ'רים לעמודים).** A file says, per kind of page, whether a feature is on and its numbers. First the contents list: on or off, and from how many titles it appears (opponents: 5, so a page with 5 or more has it). | tech | should | S | open |
| 3 | T156 | **Hovers with a mouse (ריחוף עם עכבר).** One set for every hover and what moves on a desktop, chosen with the owner at a computer, where it can be felt (2026-12-30). Before T145. | product | should | S | open |
| 4 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 5 | T13 | **Game search (חיפוש משחקים).** T31's cards, filtered by branch, season, competition, opponent, home / away, result and official, with count and record; the menu's "חיפוש משחק". A paged endpoint. | product | should | M | open |
| 6 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents. | product | should | S | open |
| 7 | T145 | **The look of filters and drop-downs (עיצוב הסינון והתפריטים הנפתחים).** One design for the filter panel, drop-downs, search boxes, chips and the order, on every page that has them, the game search (T13) too; mockups first. After T156 and T144. | product | should | M | open |
| 8 | T116 | **Opponent games in two steps ("כל המשחקים" בשני שלבים).** An opponent page loads with 10 games, and "הצג הכל" brings the rest, so the page is lighter. | tech | should | M | open |
| 9 | T160 | **Page features by device (פיצ'רים לפי מכשיר).** Overrides in T159's file: the contents list from 3 titles on a phone and from 5 on a computer. After T159. | tech | should | S | open |

## Done

| ID | Task | Done on |
|---|---|---|
| T152 | Checks never use the owner's ports | 2026-12-30 |
| T153 | A wide review every 25 tasks, ten subjects | 2026-12-30 |
| T154 | The phone's menu opens whole | 2026-12-30 |
| T155 | Page weight checked first, with its room | 2026-12-30 |
| T55 | Presses on a phone: what is pressed sinks, what opens slides | 2026-12-30 |
| T157 | Faster tasks: no waiting for the pictures' answer, a shorter second gate | 2026-12-30 |
| T149 | One definition per filter of the portals | 2026-12-30 |
| T110 | Our icon on a phone's home screen, a picture on a shared link | 2026-12-30 |
| T117 | Every section alone in its row folds | 2026-12-30 |
| T119 | A contents list by kind of page, on all its pages | 2026-12-30 |

Earlier tasks: git history; each decision row names its task.
