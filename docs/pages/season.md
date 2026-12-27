# Season page: `/<sport>/seasons/<slug>`

The reader sees a hero (a yellow titles box only when a title was won), the shelf, collectibles, numbers, squad, tables, leaders, the games list, previous / next seasons, and the contents.

- **Official games only (D82).** Win percent is over all official games; basketball per-game figures average over scored games (`games - no_result`); a ratio with a 0 denominator shows `–`.
- **The shelf is the API's `achievements`**, already official and in order; the front end has no rule of its own. A second-tier win reads "עליית ליגה" and counts in the box (D151); a cup played twice shows its year ("גביע המדינה 1966/67").
- **Not built yet:** the breadcrumb's sport and "כל העונות"; shelf cards are no links.
- **Previous / next season:** by position in the sport's list, never label arithmetic.
- **Contents jump (D165):** no filler under the last section: a jump to a short one stops at the page's end, heading in view and marked.
- **A season with titles and no games:** the shelf, no count, span or facts, the muted line "אין משחקים ידועים לעונה זו", no collectible tiles (items belong to games).

## Games list (D105)

- **Tabs by kind** (ליגה, גביע, בינלאומי, יתר המסגרות), only the kinds the season has. A panel's `#` opens its tab; choosing a tab writes nothing.
- **Card:** the whole card links to the game. Home team on top (`conventions.md`); Maccabi on top when neutral, radius or unknown (D120). The winner's row is bold, with "(ט׳)" / "(בפנ׳)" after a technical or penalties win.
- **Title game:** the trophy before Maccabi's name (owner, 2026-12-24, D119).
- **The title bar folds (D110):** a button inside the `<h2>`. Closed: the games' count. Closed state and open tab are kept per visit, restored only by Back and forward.

## Collectibles, "פריטי אספנות" (T68, D150)

First section under the shelf; only when the season has games. The four tiles of the opponent page (`pages/opponent.md`), real counts (T57, D168: no known game, the date in the name counts). A fifth tile, "שירי העונה", comes last: `song_count`, linking to the songs page filtered by sport and season (the number is what that lists); at 0 left out. Folds; the closed bar shows the sum of the numbers shown. First contents entry (phone "אספנות").

## Numbers, "מספרים עונתיים" (T79, D162)

After the collectibles; folds, no count, one contents entry; no games, no section. Tabs as in leaders; other official games count only in "all".

- **Cards:** results (draws: football always, basketball only when the season has one, volleyball never), for / against bars, one box of the rest.
- **Unknown (per tab):** all games recorded: plain; half or more: total with `*`, average over recorded games; under: "–". A stat at half in no tab is left out of all; a tab whose box would be all "–" has no box, one note. Football before 1971/72: no cards.
- **Half here, 80% in leaders:** a total can say its games; a ranking cannot. Totals add every stored value (D162).
- **Trap:** football yellows differ from the wiki's (it misses a first yellow before a red); ours is right.

## Squad (D103, D104)

Official games only; the bar folds like the games list's (closed: the player count); position rows do not fold.

- **One card at every width** (owner, 2026-12-22): the number as a box on the corner. A player is a card or in the few-games line, never both.
- **Number:** none when unknown; 0 is a real shirt in basketball. A zero stat is left out; one is in words ("שער אחד").
- **Unknown goals and points:** none known all season: games only, no top scorer; under 80% of games (D153): no top scorer, a muted line says so. `*` after a card's number has a note, also in volleyball. Points are those of games he played with points recorded, as on his page (D165).
- **Few games:** two or more players of a position with up to 3 games share one line; the top scorer keeps a card.
- **Icons** come from the profile: none without one; the legend lists only what the season shows.
- **Staff card:** a row per head coach in date order with his record (no draws in basketball and volleyball), other roles as label and names.
- **Missing data:** no lineups, staff card only; no staff, no card; neither, no section. Short lineups: a muted line "לפי ההרכבים הידועים".

## Tables, "טבלאות" (T78, D161)

After the squad; folds like it, no count on the closed bar, one contents entry. No table: no section. A season with no games still shows it.

- **At most 7 rows, never a full table** (owner, 2026-12-26): no button, no "more". Maccabi's row is yellow and bold; other teams link to their opponent page when we have one.
- **Tabs** by competition, league first; one table, no tabs.  A navy strip names the stage and a pill "מקום 2 מתוך 8" ("מתוך" left out when the table starts above place 1).
- **Phone:** goals, baskets and small points dropped, short heads; never sideways scroll.
- **Headings:** "ירדו ליגה" only in a league, "למשחקי מבחן" for test games; elsewhere "לא העפילו" (and "העפילו" above). Season still running: "מקומות הירידה", nothing above.
- **Unknown is "–"**, points never worked out; a withdrawn team keeps its row. Notes stand under the table, all of them.

## Leaders, "שיאנים" (T42, D143)

After the tables: a card per stat, tabs by kind, official games only; shared with the opponent page. Opens on the first tab with a list (kept tab or `#` still win); none: one sentence, no tabs.

- **Unknown is not zero:** a list with no recorded game is left out and a note names it; a partly recorded one says "לפי X משחקים מתוך Y". Nothing recorded at all: no section.
- **Ties share a place;** every row in place 1 is yellow. "עוד" / "פחות" move focus to the button that stays.
- **Not enough data (D153):** a list recorded in under 80% of the kind's games is not ranked; a muted line names it ("אין מספיק נתונים לדירוג"). Not the player page's rule (half, D115).
