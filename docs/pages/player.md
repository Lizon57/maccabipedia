# Player page: `/players/<id>`

The reader sees a hero, details, a titles card and the career table by season, kind or opponent. Official games only; one request (`api.md`). A person with no page is a 404. Until T32 a page counts only the nine seasons we hold.

- **Names lead here** (links on since 2026-12-24, the owner's choice, before T32): `NameLink` in the squad, the few-games line, lineups, bench and stat tables. Not the timeline's labels, not coaches. A person with no page is plain text, never muted and never "(בקרוב)".
- **The yellow box is the number of appearances**, never the shirt number. Goalkeepers: clean sheets instead of goals.
- **A missing detail has no line**, never "לא ידוע"; no age when a death date is known or the age is over 100 (`israelToday()` once per page, D116).
- **Career** is one plain bar (no fold, no contents list). The pill tabs have ids, so Back keeps the open view; all three views are in the HTML.
- **By season:** newest first, a button opens one tinted row per competition; the newest starts open, and without scripts every row shows.
- **By opponent:** the 15 with the most games, with the whole number when more; a club that changed its name is one row, under its latest name (D140); names link to the opponent page when the club has one (`pages/opponent.md`).
- **Unknown numbers (D115):** "–" in a table, left out of the strip, never 0. A sum over the known games only carries `*` and a footnote. A basketball row with a stat recorded in under half its games shows "–", with one line under the table. There is no star on those rows: it would mark most since 1989.
- **Back keeps** the open tab and seasons, and the table's scroll.
- **Known limit:** in development a big player page's first render takes 3.5 to 5 s, past the header's 5 s limit.
