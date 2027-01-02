# Roadmap

7 to 12 open tasks, the first is next; 22 from 2026-12-31, the owner's choice: a new task goes to Parked until there is room. The user picks one; `CLAUDE.md` says who runs it. Its notes, when it has any, are in `roadmap/T<nn>.md`. A finished task's row is deleted: `git log --grep T<nn>` has it. `/task-finish` refills to 12 and re-ranks when 7 are left.

- **Order:** agreed by the tech lead and product manager. **Owner:** product or tech. **Need:** must / should / nice. **Effort:** S (a day) / M (a few days) / L (a week+).
- **Parked:** `roadmap-parked.md`, in order; the first return at the next refill. **A new ID** is the highest in `git log` and `docs/` plus one.
- **Health review** every 10 finished tasks (the owner, 2026-12-30). Last: in the commit of T182. At the next: the minutes a pick again (T178: 60 before, the aim is 48). The whole-repo review of 2026-12-28: `docs/reviews/2026-12-28/` (not in git).
  - Left open and dropped, to revisit: `roadmap/dropped.md`; the owner's no: `roadmap/declined.md`.
- **Wide review** every 25 finished tasks (about 2 days), one of ten subjects (`wide-review` skill, T153). Last: in the commit of T182. Done this round: 1 (speed), 2 (header and menu; one picked: T154), 3 (how we work; all picked: T167). Next: 4, a reader's questions.
- **Open owner decisions:** O3, is the API public (if not, let through only the paths our pages ask for: today the full leaders lists, opponents' and players'); with T67.

## Open

| ID | Task | Owner | Need | Effort |
|---|---|---|---|---|
| T45 | **What the header info bar shows (פס הנתונים).** Agree with the owner which facts, per page and sport, then build; not the song page. | product | should | S |
| T20 | **Icons (סמלים).** One set, the owner's choice; first in the game page's facts strip, in place of words. **After T45.** | product | should | S |
| T144 | **Which filters each list has (אילו סינונים מופיעים).** Agree with the owner which filters and orders appear, per page and branch, as T45 does for the info bar; then build. Starts with the opponents; not the game search (T165). | product | should | S |
| T163 | **Review the game search's banner (באנר חיפוש המשחקים).** Its slides teach the search, unlike the other portals' photos: go over the words, the pictures and the example searches with the owner (2026-12-30). | product | should | S |
| T120 | **Wide tables on phones (טבלאות רחבות בנייד).** Decide with the owner, table by table, what a phone shows and what it drops, so a reader scrolls sideways less. | product | should | M |
| T89 | **Collectibles on the game page (פריטי אספנות בעמוד המשחק).** The block shows the ticket (T182) and the poster (T193); with T187 the programmes and scarves too, and this one goes (the owner, 2027-01-01). | product | should | S |
| T40 | **Media icons on the match cards (אייקוני מדיה).** An icon for each kind of item we hold (posters, tickets, programmes, scarves); the owner first confirms version 1 without links, at T89's questions. | product | should | M |
| T105 | **Real footnotes (הערות מהוויקי).** The wiki's own `<ref>`s in place of the sample notes on season, player and game pages. First: count them; with few, removing the samples may be the task. | product | should | M |
| T28 | **People: names, renames and the cross-sport merge.** Several names join by wiki page, a person in two sports gets one ID (D36). | tech | should | S |
| T67 | **Test site on a server (staging).** On its server (D18, D24), behind a login, updated from `main`. **Waits: Hetzner, Cloudflare accounts.** | tech | should | M |
| T83 | **Found a mistake? (מצאתם טעות?).** A link at every page's foot to the wiki's contact form, naming the page. **After T67.** | product | should | S |
| T63 | **Site usage and errors report (דוח שימוש ותקלות).** A private dashboard of pages, searches, clicks, errors; the owner picks which. **After T67.** | product | should | M |
