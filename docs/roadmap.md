# Roadmap

7 to 12 open tasks. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 3 finished tasks. Last: with T154, 2026-12-30 (its findings went into T155 and the notes of T149, T116, T118, T81 and T117). The whole-repo review of 2026-12-28 is done (T121 to T133, T140); its findings: `docs/reviews/2026-12-28/` (not in git).
  - **Four rules wait for the owner's yes:** (1) `task` skill: a change of page weight is tried small and measured with `page-speed.mjs` before it is built whole, and a limit changes only by the final code's number; (2) `frontend-tests.md`: a test that fails now and then is fixed when first seen, not rerun; (3) `task` skill: what is said to hold everywhere is tried from each of its places, at each width; (4) `css.md`: paper is looked at in a printed PDF, upright and on the side.
  - Left open and dropped, to revisit: `roadmap/dropped.md`; the owner's no: `roadmap/declined.md`.
- **Wide review** every 25 finished tasks (about 2 days), one of ten subjects (`wide-review` skill, T153). Finished since the last: **2 of 25** (T153, T154). Done this round: 2 (header and menu, 2026-12-30; one picked: T154). Next: 1, speed.
- **Open owner decisions:** O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T149 | **One definition per filter (הגדרה אחת לכל סינון).** Each filter is one object and a portal lists the ones it has; the portal files get folders of their own. First: T13, T144 and T145 build on it. | tech | should | S | open |
| 2 | T155 | **The weight check first, with its room (משקל הדפים).** The gate weighs every kind of page before its long browser tests and prints how much room is left; one limit for what all pages share, a small one per page. Before T55, T110 and T117. | tech | should | S | open |
| 3 | T81 | **The season's story (סיכום העונה).** The opening of the wiki's own season summary, a whole paragraph, on the season page, for the 58 seasons that have one; the rest settled in mockups; no photos (T53, D27). | product | should | M | open |
| 4 | T55 | **Hovers and transitions (ריחוף ומעברים).** One set for every hover and press, and one side padding for the buttons, chosen with the owner. Before T145. | product | should | S | open |
| 5 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 6 | T13 | **Game search (חיפוש משחקים).** T31's cards, filtered by branch, season, competition, opponent, home / away, result and official, with count and record; the menu's "חיפוש משחק". A paged endpoint; after T149. | product | should | M | open |
| 7 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents; after T149. | product | should | S | open |
| 8 | T145 | **The look of filters and drop-downs (עיצוב הסינון והתפריטים הנפתחים).** One design for the filter panel, drop-downs, search boxes, chips and the order, on every page that has them, the game search (T13) too; mockups first. After T55 and T144. | product | should | M | open |
| 9 | T116 | **Opponent games in two steps ("כל המשחקים" בשני שלבים).** An opponent page loads with 10 games, and "הצג הכל" brings the rest, so the page is lighter. | tech | should | M | open |
| 10 | T110 | **Link preview and home-screen icon (תצוגה בשיתוף ואייקון לנייד).** Our icon on a phone's home screen; title, line and picture when a page is shared. The owner picks the picture and the icon's background. | product | should | S | open |
| 11 | T117 | **Every full-width section folds (כל אזור ברוחב מלא מתקפל).** A section alone in its row, with no box beside it, gets the plus and minus; two side by side do not. | product | should | S | open |
| 12 | T119 | **A contents list by rule (תוכן עניינים לפי כלל).** A page with more than 3 section titles gets the table of contents; the rule goes in `.claude/rules/ui.md`. After T117. | product | should | S | open |

## Done

| ID | Task | Done on |
|---|---|---|
| T108 | A shorter trophy cabinet on phones, the usual section bar | 2026-12-29 |
| T113 | Doubles and three-title seasons on the trophy pages | 2026-12-29 |
| T142 | Keyboard focus that shows, the gate's verdict last | 2026-12-30 |
| T107 | A second dev server beside the owner's site | 2026-12-30 |
| T150 | Lighter season pages: squad and leaders sent once as small data | 2026-12-30 |
| T115 | A pressed note number blinks yellow wherever it stands | 2026-12-30 |
| T151 | Both teams and whole tables on paper | 2026-12-30 |
| T152 | Checks never use the owner's ports | 2026-12-30 |
| T153 | A wide review every 25 tasks, ten subjects | 2026-12-30 |
| T154 | The phone's menu opens whole | 2026-12-30 |

Earlier tasks: git history; each decision row names its task.
