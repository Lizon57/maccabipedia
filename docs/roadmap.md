# Roadmap

7 to 12 open tasks. The user picks one; `CLAUDE.md` says who runs it. Its notes (`roadmap-notes.md`) then move to the task file. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 3 finished tasks. Last: T104, 2026-12-28; 0 finished since.
  - Dropped, to revisit: `roadmap-notes.md`, end.
  - Open owner decisions: O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T33 | **Home page (דף הבית)** at `/`: the owner picks from three mockups ("היום לפני…", latest seasons, last games per sport). One new API endpoint. | product | should | M | open |
| 2 | T106 | **Cheaper browser tests on GitHub.** A push runs only the short set and the full one runs nightly, since `pnpm gate` runs it before every push; Windows only for the dev loop's own scripts. The owner decides: it changes D126. | tech | should | S | open |
| 3 | T101 | **One page per club (עמוד אחד לכל יריבה).** Clubs with two opponent pages under two spellings, mostly in basketball, are joined by a hand-kept list the owner confirms, so record, leaders and collectibles are whole. No export. | tech | should | S | open |
| 4 | T58 | **Opponents list (כל היריבות).** Every club Maccabi met in an official game, by branch, found by name and sorted by games or name (country where known), each with its record and a link to its page; mockups first. | product | should | M | open |
| 5 | T98 | **Update `README.md`.** What the site is, its parts, how to run and check it, and where the docs are. | tech | should | S | open |
| 6 | T92 | **First and last games (המשחקים שלו).** On the player page: his first game, first goal or basket, best scoring game and last game, each linking to its game; mockups first. No export. | product | should | M | open |
| 7 | T93 | **Most titled players (שיאני התארים).** The players who won the most titles in each branch, each linking to his page; the mockups show it in the trophy cabinet and in the players portal's "שיאנים". No export. | product | should | M | open |
| 8 | T55 | **Hovers and transitions (ריחוף ומעברים).** One set for every hover and press, and one side padding for the buttons, chosen with the owner. | product | should | S | open |
| 9 | T81 | **The season's story (סיכום העונה).** The opening of the wiki's own season summary on the season page, for the 58 seasons that have one; the rest settled in mockups; no photos (T53, D27). | product | should | M | open |
| 10 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 11 | T70 | **Tab icon and link preview (סמל הלשונית).** Our icon in tabs and on a phone's home screen; title, line and picture when a page is shared. The owner picks the icon. | product | should | S | open |

## Done

| ID | Task | Done on |
|---|---|---|
| T95 | One button, one focus outline | 2026-12-27 |
| T88 | Large text on every page | 2026-12-27 |
| T96 | The whole season table | 2026-12-27 |
| T97 | Show all leaders | 2026-12-27 |
| T99 | Faster opponent pages | 2026-12-27 |
| T44 | Players portal | 2026-12-27 |
| T82 | Player height and table links | 2026-12-27 |
| T102 | Faster, safer agent workflow | 2026-12-27 |
| T103 | Footnotes | 2026-12-27 |
| T104 | Reading progress above the menu | 2026-12-28 |

Earlier tasks: git history; each decision row names its task.
