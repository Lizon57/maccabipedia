# Roadmap

7 to 12 open tasks. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task moves to **Done** (last 10 stay); `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Priority:** 1 = next, agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill.
- **Health review** every 3 finished tasks. Last: with T146, 2026-12-29 (new: T149, T150; the rest went into T142, T145, T147, T148). The whole-repo review of 2026-12-28 is done (T121 to T133, T140); its findings: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`.
  - Open owner decisions: O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T33 | **Home page (דף הבית)** at `/`: the owner picks from three mockups ("היום לפני…", latest seasons, last games per sport). One new API endpoint. | product | should | M | open |
| 2 | T101 | **One page per club (עמוד אחד לכל יריבה).** Clubs with two opponent pages under two spellings, mostly in basketball, are joined by a hand-kept list the owner confirms, so record, leaders and collectibles are whole. No export. **Waits for the owner** (2026-12-29): it needs research and rules from them. | tech | should | S | open |
| 3 | T92 | **First and last games (המשחקים שלו).** On the player page: his first game, first goal or basket, best scoring game and last game, each linking to its game; mockups first. No export. | product | should | M | open |
| 4 | T55 | **Hovers and transitions (ריחוף ומעברים).** One set for every hover and press, and one side padding for the buttons, chosen with the owner. | product | should | S | open |
| 5 | T81 | **The season's story (סיכום העונה).** The opening of the wiki's own season summary on the season page, for the 58 seasons that have one; the rest settled in mockups; no photos (T53, D27). | product | should | M | open |
| 6 | T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S | open |
| 7 | T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents, the first with the filter panel. | product | should | S | open |
| 8 | T145 | **The look of filters and drop-downs (עיצוב הסינון והתפריטים הנפתחים).** One design for the filter panel, drop-downs, search boxes, chips and the order, on every page that has them; mockups first. After T144, beside T55. | product | should | M | open |
| 9 | T110 | **Link preview and home-screen icon (תצוגה בשיתוף ואייקון לנייד).** Our icon on a phone's home screen; title, line and picture when a page is shared. The owner picks the picture and the icon's background. | product | should | S | open |
| 10 | T108 | **A shorter trophy cabinet on phones (ארון קצר בנייד).** A way past the endless scroll: today every cup (126 in basketball) comes before the most titled players; mockups first. Phones only. | product | should | S | open |
| 11 | T112 | **Trophy pages in a light look (עמודי התארים בבהיר).** The three cabinets are dark while the whole site is light: mockups of a light version beside today's, the owner picks. | product | should | S | open |
| 12 | T114 | **Photo tiles on the players portal, one look for tabs (כרטיסי שחקנים עם תמונה ועיצוב אחיד ללשוניות).** The current squad's tiles get the player's photo and a corner number; "כל השחקנים" becomes tiles instead of a table; every tab of the site takes the portal tabs' look. Drawn 2026-12-28; the owner answers three questions first. | product | should | M | open |

## Done

| ID | Task | Done on |
|---|---|---|
| T140 | A gate that repeats only what changed | 2026-12-28 |
| T130 | Closed parts of a page sent as data | 2026-12-29 |
| T131 | Back-end structure: the read model | 2026-12-29 |
| T132 | New data without a restart | 2026-12-29 |
| T133 | Name index; repo tools in `scripts/` | 2026-12-29 |
| T53 | Picture storage on Cloudflare | 2026-12-29 |
| T141 | Sync of player and squad photos from the live wiki | 2026-12-29 |
| T09 | Seasons page, an album with a title filter | 2026-12-29 |
| T58 | Opponents portal, with a filter panel for later portals | 2026-12-29 |
| T146 | Venues portal, with Maccabi's homes on top | 2026-12-29 |

Earlier tasks: git history; each decision row names its task.
