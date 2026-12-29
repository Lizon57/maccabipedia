# Roadmap

7 to 12 open tasks. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 3 finished tasks. Last: with T112, 2026-12-29 (its findings went into T142, T108, T150 and T149). The whole-repo review of 2026-12-28 is done (T121 to T133, T140); its findings: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`.
  - Open owner decisions: O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T108 | **A shorter trophy cabinet on phones (ארון קצר בנייד).** A way past the endless scroll: today every cup (126 in basketball) comes before the most titled players. Phones only. One set of mockups and one build with T113. | product | should | S | open |
| 2 | T142 | **Keyboard focus that shows, and the gate's verdict last (סימון המקלדת ותוצאת הבדיקות).** On white, in the phone contents list and the season tables, keyboard readers hardly see where they are: one outline that shows on any ground, with a test. Also: `pnpm gate` ends with one clear line, no speed step after a photo sync, longer script-test timeouts, short rules. | tech | should | S | open |
| 3 | T113 | **Doubles and three-title seasons (דאבלים ושלושה תארים בעונה).** Two sections on each trophy page, as in the wiki: the seasons with league and State Cup, and those with three titles or more, each linking to its season. One set of mockups and one build with T108. | product | should | S | open |
| 4 | T55 | **Hovers and transitions (ריחוף ומעברים).** One set for every hover and press, and one side padding for the buttons, chosen with the owner. | product | should | S | open |
| 5 | T150 | **Room on the season page (מקום בעמוד העונה).** The heaviest season page is at 38.6 of 40 KB: its heaviest part comes only when opened, target 35 KB. Before T81, T80 and T105. | tech | should | M | open |
| 6 | T81 | **The season's story (סיכום העונה).** The opening of the wiki's own season summary on the season page, for the 58 seasons that have one; the rest settled in mockups; no photos (T53, D27). | product | should | M | open |
| 7 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 8 | T149 | **One definition per filter (הגדרה אחת לכל סינון).** Each filter is one object and a portal lists the ones it has; the portal files get folders of their own. Before T144. | tech | should | S | open |
| 9 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents, the first with the filter panel. | product | should | S | open |
| 10 | T145 | **The look of filters and drop-downs (עיצוב הסינון והתפריטים הנפתחים).** One design for the filter panel, drop-downs, search boxes, chips and the order, on every page that has them; mockups first. After T144, beside T55. | product | should | M | open |
| 11 | T115 | **A pressed note number blinks yellow (הבהוב מספר ההערה).** Pressing a footnote's number blinks yellow at once on every place that number stands: in the text, at the side and in the list at the page's end. | product | should | S | open |
| 12 | T110 | **Link preview and home-screen icon (תצוגה בשיתוף ואייקון לנייד).** Our icon on a phone's home screen; title, line and picture when a page is shared. The owner picks the picture and the icon's background. | product | should | S | open |

## Done

| ID | Task | Done on |
|---|---|---|
| T132 | New data without a restart | 2026-12-29 |
| T133 | Name index; repo tools in `scripts/` | 2026-12-29 |
| T53 | Picture storage on Cloudflare | 2026-12-29 |
| T141 | Sync of player and squad photos from the live wiki | 2026-12-29 |
| T09 | Seasons page, an album with a title filter | 2026-12-29 |
| T58 | Opponents portal, with a filter panel for later portals | 2026-12-29 |
| T146 | Venues portal, with Maccabi's homes on top | 2026-12-29 |
| T92 | The player's timeline: first, best and last games | 2026-12-29 |
| T114 | Photo tiles on the players portal, one look for tabs | 2026-12-29 |
| T112 | Trophy pages and the most titled players in a light look | 2026-12-29 |

Earlier tasks: git history; each decision row names its task.
