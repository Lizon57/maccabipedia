# Roadmap

7 to 12 open tasks. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 3 finished tasks. Last: with T132, 2026-12-29; T133 is the first task since. The whole-repo review of 2026-12-28 is done (T121 to T133, T140); its findings: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`.
  - Open owner decisions: O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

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
| T125 | Lighter pages | 2026-12-28 |
| T126 | Reader fixes that need no design | 2026-12-28 |
| T127 | Reader changes picked from pictures | 2026-12-28 |
| T128 | One "sound page" module for the browser tests | 2026-12-28 |
| T129 | Front-end structure: one model per page | 2026-12-28 |
| T140 | A gate that repeats only what changed | 2026-12-28 |
| T130 | Closed parts of a page sent as data | 2026-12-29 |
| T131 | Back-end structure: the read model | 2026-12-29 |
| T132 | New data without a restart | 2026-12-29 |
| T133 | Name index; repo tools in `scripts/` | 2026-12-29 |

Earlier tasks: git history; each decision row names its task.
