# Player page: `/players/<id>`

The reader sees a hero, details, a titles card, his high points and the career table by season, kind or opponent. Official games only; one request (`api.md`). The breadcrumb's "כל השחקנים" opens his branch's list (`players.md`); its sport crumb is grey. A person with no page is a 404. The whole wiki is in (T32).

- **Names lead here** (links on since 2026-12-24, the owner's choice): `NameLink` in the squad, the few-games line, lineups, bench and stat tables. Not the game timeline's labels; a coach's name leads to his coach page (`coach.md`). A person with no page is plain text, never muted and never "(בקרוב)".
- **The number of appearances** (never the shirt number) is the yellow box, or, when we hold the player's photo (T86, D166), the foot of a photo card with a yellow frame; the screen reader hears it once. Goalkeepers: clean sheets instead of goals.
- **A missing detail has no line**, never "לא ידוע"; no age when a death date is known or the age is over 100 (`israelToday()` once per page, D116).
- **"מהיציע והאלבום" (T51, D172):** a card before the career (phone: after details and titles; desktop: first under the hero) with up to three tiles: the song (blue, one link to the song page; muted line "לפי ״X״ של Y · season", unknown parts left out), stickers and cards, photos. Numbers come from the wiki's categories (D171). A tile with nothing is left out, never 0 or "(בקרוב)"; no tiles, no section; title "מהאלבום" with only album tiles, "מהיציע" with only a song. Several songs: the one named as the player, else the lowest wiki page ID, labelled "1 מתוך N". The sticker and photo tiles are not links yet (T69).
- **He also coached (T171):** a card first under the hero leads to his coach page: games, when, titles (`coach.md`).
- **The coach page shares these blocks** (`components/ui/career`, `lib/career`).
- **Career** is one section. Its tabs have the site's one tab look (D201); all three views are in the HTML, closed rows too (print, no scripts). Its numbers go to the browser as data (T130): it halved React's copy of a long career; the whole table as data made a short career's first visit 1.2 KB heavier.
- **Titles card:** each season is a link; 44px for a finger, close together with a mouse.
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

## "אירועים בולטים" (T92)

After "מהיציע והאלבום", before the career: up to four of his official games on a line by date, each stop one link to the game.

- **Owner's choice (2026-12-29):** a timeline with four fixed places; one game, one stop. The first win of the wiki's profile is left out (nearly always the debut).
- **Under 4 games:** as many stops as games, the other places stay empty (from 48rem always quarters, from the right; a phone's line stands). One game is one stop, "המשחק היחיד" (a current player: "משחק הבכורה"), with what he scored under it.
- **Order of choice** (`domain/moments.py`), until the places are full:
  1. debut and last game;
  2. football: first goal (a goalkeeper, by position: first clean sheet), then best game; basketball and volleyball: a title game, then best game;
  3. football: a title game (international cup, championship, State Cup, other; the earliest of the best kind; never a promotion);
  4. first derby, first international game, biggest win;
  5. a round game number, the largest that is free.
- **Joining:** debut, first goal or clean sheet, best and last share a stop when they are one game. Any other choice whose game is already on the line is skipped, and the place goes to the next in the order, never to another title.
- **Best game that is the chosen title game** (basketball, volleyball): named after the record, the title under it.
- **Data rules:** a best game needs 2 or more goals or points, known in at least half his games (the earliest on a tie); a first goal or clean sheet needs the data of every earlier game (D152).
- **The star:** a record with some games unknown carries `*`, explained in one line under the card.
- **Never "first title":** the wiki misses title games (no basketball championship game after 1977), and he may have missed the deciding one.

## Footnotes (T103)

Sample notes: two season rows of the career, the newest and the third (`shell.md`).

## Data rules

What the API's fields mean: `openapi.json`; rules of every page: `api.md`.

- **Who has a page:** a Maccabi person who took part (`season.md`) in an official game, with no placeholder name: 798 football, 417 basketball, 268 volleyball (2026-12-27).
- **Periods (D114):** split only where he missed a *known* season, one with an official game of a full Maccabi lineup; `current` when no known season follows his last. 117 football, 44 basketball and 43 volleyball players have several.
- **Titles (D113):** won official entries of the seasons he took part in; a league is one `championship` row, the rest by the competition's current name (`shelf.TITLE_GROUP_NAMES` renames two), in shelf order. Basketball equals the wiki's own count for 362 of 403 players; the other 41 are ours on purpose (25 are seasons not yet counted there, 14 from 1953-1966 where the wiki misses cups, 2 count fewer seasons than the lineups show).
- **Goals known in a football game (D152):** it has Maccabi lines and the goal events reach Maccabi's score (0 needs none; an awarded game with a lineup is known). Assists from the season 1972/73, cards from 1971/72: by season, never by date.
- **A row can be "–" where its parts have numbers,** so a stat's rows can add up to less than the total, never more. Eight basketball careers with a drawn game have wins plus losses one short of the games (accepted).
- **Opponents:** cut to 15 after joining a club's names. Seasons, periods and title years come oldest first; the page turns them round.
- **Song (D171):** a name two people share gives none.
