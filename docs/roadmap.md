# Roadmap

7 to 12 open tasks. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 3 finished tasks. Last: with T132, 2026-12-29 (its findings: T133, T92, T67); T121 to T133 come from the whole-repo review of 2026-12-28. The next one after the third task from here.
  - Left open and dropped, to revisit: `roadmap/dropped.md`.
  - Open owner decisions: O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## First: the review of 2026-12-28

Agreed with the owner, in this order, before the open list (which is not refilled meanwhile). After T127 the owner looks at the results before T128. Findings and plan: `docs/reviews/2026-12-28/` (not in git).

| ID | Task | Effort | Status |
|---|---|---|---|
| T121 | Public repo check: docs, secrets in the history, every browser test on a push | S | done 2026-12-28 |
| T122 | Docs, first half: agents' reading lists, one notes file per task, finished task files aside | S | done 2026-12-28 |
| T123 | Docs, second half: decisions archive, rules loaded by path, `api.md` trimmed, stale lines, four guards | M | done 2026-12-28 |
| T124 | Faster, lighter API: finished answers kept, less memory, cache headers | M | done 2026-12-28 |
| T125 | Lighter pages: no prefetch on content links, banner sizes, CSS split; the speed check sees layout shift (takes T100 in) | M | done 2026-12-28 |
| T126 | Reader fixes that need no design | M | done 2026-12-28 |
| T127 | Reader changes the owner picks from pictures | S | done 2026-12-28 |
| T128 | Browser tests: one "sound page" module, one page list, fewer double runs | M | done 2026-12-28 |
| T129 | Front-end structure: one model per page, one team table, folders in `ui/` | L | done 2026-12-28 |
| T140 | A gate that repeats only what changed (from the health review) | S | done 2026-12-28 |
| T130 | Closed parts of a page sent as data, measured first | M | done 2026-12-29 |
| T131 | Back-end structure: read model outside the store, table registry, no fake store | L | done 2026-12-29 |
| T132 | New data without a restart; needs T131 | M | done 2026-12-29 |
| T133 | Name index for search; repo tools in a root `scripts/` | M | in progress |

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T33 | **Home page (דף הבית)** at `/`: the owner picks from three mockups ("היום לפני…", latest seasons, last games per sport). One new API endpoint. | product | should | M | open |
| 2 | T101 | **One page per club (עמוד אחד לכל יריבה).** Clubs with two opponent pages under two spellings, mostly in basketball, are joined by a hand-kept list the owner confirms, so record, leaders and collectibles are whole. No export. | tech | should | S | open |
| 3 | T58 | **Opponents list (כל היריבות).** Every club Maccabi met in an official game, by branch, found by name and sorted by games or name (country where known), each with its record and a link to its page; mockups first. | product | should | M | open |
| 4 | T92 | **First and last games (המשחקים שלו).** On the player page: his first game, first goal or basket, best scoring game and last game, each linking to its game; mockups first. No export. | product | should | M | open |
| 5 | T55 | **Hovers and transitions (ריחוף ומעברים).** One set for every hover and press, and one side padding for the buttons, chosen with the owner. | product | should | S | open |
| 6 | T81 | **The season's story (סיכום העונה).** The opening of the wiki's own season summary on the season page, for the 58 seasons that have one; the rest settled in mockups; no photos (T53, D27). | product | should | M | open |
| 7 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 8 | T110 | **Link preview and home-screen icon (תצוגה בשיתוף ואייקון לנייד).** Our icon on a phone's home screen; title, line and picture when a page is shared. The owner picks the picture and the icon's background. | product | should | S | open |
| 9 | T108 | **A shorter trophy cabinet on phones (ארון קצר בנייד).** A way past the endless scroll: today every cup (126 in basketball) comes before the most titled players; mockups first. Phones only. | product | should | S | open |
| 10 | T112 | **Trophy pages in a light look (עמודי התארים בבהיר).** The three cabinets are dark while the whole site is light: mockups of a light version beside today's, the owner picks. | product | should | S | open |
| 11 | T113 | **Doubles and three-title seasons (דאבלים ושלושה תארים בעונה).** Two sections on each trophy page, as in the wiki's "מאחורי המספרים": the seasons with league and State Cup, and those with three titles or more, each linking to its season; mockups first. No export. | product | should | S | open |
| 12 | T114 | **Photo tiles on the players portal, one look for tabs (כרטיסי שחקנים עם תמונה ועיצוב אחיד ללשוניות).** The current squad's tiles get the player's photo and a corner number; "כל השחקנים" becomes tiles instead of a table; every tab of the site takes the portal tabs' look. Drawn 2026-12-28; the owner answers three questions first. | product | should | M | open |

## Done

| ID | Task | Done on |
|---|---|---|
| T99 | Faster opponent pages | 2026-12-27 |
| T44 | Players portal | 2026-12-27 |
| T82 | Player height and table links | 2026-12-27 |
| T102 | Faster, safer agent workflow | 2026-12-27 |
| T103 | Footnotes | 2026-12-27 |
| T104 | Reading progress above the menu | 2026-12-28 |
| T106 | Cheaper browser tests on GitHub | 2026-12-28 |
| T93 | Most titled players | 2026-12-28 |
| T98 | An up-to-date README | 2026-12-28 |
| T70 | Tab icon | 2026-12-28 |

Earlier tasks: git history; each decision row names its task.
