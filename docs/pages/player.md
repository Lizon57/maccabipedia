# Player page: `/players/<id>`

The reader sees a hero, details, a titles card and the career table by season, kind or opponent. Official games only; one request (`api.md`). The breadcrumb's "כל השחקנים" opens his branch's list (`players.md`); its sport crumb is grey. A person with no page is a 404. The whole wiki is in (T32).

- **Names lead here** (links on since 2026-12-24, the owner's choice): `NameLink` in the squad, the few-games line, lineups, bench and stat tables. Not the timeline's labels, not coaches. A person with no page is plain text, never muted and never "(בקרוב)".
- **The number of appearances** (never the shirt number) is the yellow box, or, when we hold the player's photo (T86, D166), the foot of a photo card with a yellow frame; the screen reader hears it once. Goalkeepers: clean sheets instead of goals.
- **A missing detail has no line**, never "לא ידוע"; no age when a death date is known or the age is over 100 (`israelToday()` once per page, D116).
- **"מהיציע והאלבום" (T51, D172):** a folding card before the career (phone: after details and titles; desktop: first under the hero) with up to three tiles: the song (blue, one link to the song page; muted line "לפי ״X״ של Y · season", unknown parts left out), stickers and cards, photos. Numbers come from the wiki's categories (D171). A tile with nothing is left out, never 0 or "(בקרוב)"; no tiles, no section; title "מהאלבום" with only album tiles, "מהיציע" with only a song. Several songs: the one named as the player, else the lowest wiki page ID, labelled "1 מתוך N". The sticker and photo tiles are not links yet (T69).
- **Tile widths:** from 48rem the song is twice as wide as another tile and a lone tile takes half the row; on a phone the song and a lone tile take the full row, two number tiles share the one under the song.
- **Career** is one plain bar (no fold, no contents list). Its tabs are the players portal's strip (`ui/tab-strip`); they have ids, so Back keeps the open view; all three views are in the HTML.
- **By season:** newest first, a button opens one tinted row per competition; the newest starts open, and without scripts every row shows. With several periods each has a grey row that folds its seasons (all start open): closed, the periods stand one under the other to compare.
- **By competition:** the kinds start closed; a button opens a kind's competitions.
- **Height:** seven rows at most, the rest scrolls inside (`--tall-max`; owner, 2026-12-28).
- **By opponent:** the 15 with the most games, with the whole number when more; a club that changed its name is one row, under its latest name (D140); names link to the opponent page when the club has one (`pages/opponent.md`).
- **Unknown numbers (D115):** "–" in a table, left out of the strip, never 0. A sum over the known games only carries `*` and a footnote. A basketball row with a stat recorded in under half its games shows "–", with one line under the table. There is no star on those rows: it would mark most since 1989.
- **Old football (D152):** goals "–" when known in under half his games, else the sum with `*`; the goal average and the penalties column follow. Assists and cards: "–" before 1972/73 and 1971/72, else the sum of the later games with `*`. A footnote explains `*` and "–". A game page still shows every event it has.
- **Points (D165):** those of the lines he played, in games whose points are recorded, the same sum as the season card; `*` when a game he played has none, with a footnote in both points sports; none recorded: "–". Volleyball shows football's "קו (–) מסמן נתון שלא ידוע" line.
- **Football "בהרכב" and clean sheets** are "–" (left out of the strip) when no lineup of the row says who started; known in only some games, the number stays, unmarked.
- **Back keeps** the open tab, periods, seasons and kinds, and the table's scroll.
- **Known limit:** in development a big player page's first render takes 3.5 to 5 s, past the header's 5 s limit.

## Footnotes (T103)

Sample notes: two season rows of the career, the newest and the third (`shell.md`).
