# Season page: `/<sport>/seasons/<slug>`

The hero's titles box shows only with a title won. Footnotes are sample text (`shell.md`).

- **Official games only (D82).** Basketball per-game figures average over scored games; a ratio with a 0 denominator shows `–`.
- **The shelf is the API's `achievements`**, no front-end rule. A second-tier win reads "עליית ליגה" and counts in the box (D151); a cup played twice shows its year ("גביע המדינה 1966/67").
- **Breadcrumb:** "כל העונות" opens the seasons page at this branch and decade; the sport is not built yet.
- **A shelf card opens its kind's games tab**; with no games of that kind, or one kind only, it is plain. The wiki's `*` after a stage (one season) is dropped: its reason stands under the table.
- **"העונה הנוכחית"** beside the games' count on the sport's newest season; no date, and its games stay oldest first (owner, 2026-12-28).
- **Titles and no games:** the shelf, the muted line "אין משחקים ידועים לעונה זו", no count, span, facts or collectibles.

## Games list (D105)

- **Tabs by kind**, only the season's; a panel's `#` opens its tab.
- **Card:** the whole card links to the game; no round, no row for it. The title's legend says what the line under a card means, only for the results shown. Home team on top; Maccabi on top when neutral, radius or unknown (D120). The winner is bold (the result in words for screen readers), "(ט׳)" / "(בפנ׳)" after a technical or penalties win.
- **Title game:** the trophy before Maccabi's name (owner, 2026-12-24, D119).
- **Closed (D110),** the bar shows the games' count. Closed state and open tab are kept per visit, restored only by Back and forward.

## Collectibles, "פריטי אספנות" (T68, D150)

Under the shelf, only with games and a number to show: the opponent page's four tiles (`pages/opponent.md`; T57, D168), then "שירי העונה" (`song_count`, to the songs page filtered by sport and season; left out at 0). The closed bar shows the sum shown. First in the contents.

## Numbers, "מספרים עונתיים" (T79, D162)

After the collectibles. Under 3 official games, no section. Tabs as in leaders; other official games count only in "all".

- **Cards:** results (draws: football always, basketball only when the season has one, volleyball never), for / against, one box of the rest, on a wide block the third card of the row. Middle mark: football's one shared for / against bar, basketball's and volleyball's results bar (owner, 2026-12-28).
- **Unknown (per tab):** all games recorded: plain; half or more: total with `*`, average over recorded games; under: "–". A stat at half in no tab is left out of all; a tab whose box would be all "–" has no box, one note. Football before 1971/72: no cards.
- **Half here, 80% in leaders:** a total can say its games, a ranking cannot (D162).
- **Trap:** football yellows differ from the wiki's (it misses a first yellow before a red); ours is right.

## Squad (D103, D104)

Official games only. The closed bar shows the player count; position rows do not fold.

- **One card at every width** (owner, 2026-12-22). A player is a card or in the few-games line, never both.
- **Height** top left, basketball and volleyball only, none when unknown; on those cards a name too long is cut with "…" (owner, 2026-12-27).
- **Number:** none when unknown; 0 is a real shirt in basketball. A zero stat is left out; one is in words ("שער אחד").
- **Unknown goals and points:** none known all season: games only; under 80% of games (D153): a muted line says why. Either way no top scorer. `*` after a card's number has a note, also in volleyball. Points are those of games he played with points recorded, as on his page (D165).
- **Few games:** two or more players of a position with up to 3 games share one line; the top scorer keeps a card.
- **Icons** come from the profile: none without one; the legend lists only what the season shows.
- **Staff card:** head coaches in date order, each with his record (no draws in basketball and volleyball).
- **Missing data:** no lineups, staff card only; no staff, no card; neither, no section. Short lineups: the muted line "לפי ההרכבים הידועים".

## Tables, "טבלאות" (T78, D161, D181)

After the squad; no count on the closed bar. No table: no section; a season with no games still shows it.

- **7 rows until "הצג הכל"** (D181); no link on 7 or fewer. Open: every row, no inner scroll; kept for Back. Maccabi's row is yellow and bold; other teams link to their opponent page when we have one.
- **Tabs** by competition, league first. The pill "מקום 2 מתוך 8" drops "מתוך" when the table starts above place 1.
- **Columns never move on "הצג הכל":** none is sized by the rows showing.
- **Phone:** columns are dropped, never sideways scroll.
- **Headings:** "למשחקי מבחן" for test games, "לא העפילו" (and "העפילו" above) outside a league. The teams going down, season over or running, get a red line instead (D194), its words for screen readers only. Running season: nothing above.
- **Unknown is "–"**, points never worked out; a withdrawn team keeps its row. Notes stand under the table, all of them.
- **On paper** (T151): every column, under its full word.

## Leaders, "שיאנים" (T42, D143, D182)

After the tables: a card per stat, tabs by kind, official games only; shared with the opponent page and the players portal (`players.md`). Opens on the first tab with a list (kept tab or `#` still win); none: one sentence, no tabs.

- **Unknown is not zero:** a list with no recorded game is left out and a note names it; a partly recorded one says "לפי X משחקים מתוך Y". Nothing recorded at all: no section.
- **Ties share a place;** every row in place 1 is yellow.
- **7 rows, then "הצג הכל"** (D182): one way (D207), a scroll inside the card, which keeps its height; a long list is drawn in pieces (D208). Back keeps it open and in place. A fade with an arrow over the last row says there is more, gone at the end.
- **Not enough data (D153):** a list recorded in under 80% of the kind's games is not ranked; a muted line names it ("אין מספיק נתונים לדירוג"). Not the player page's rule (half, D115).

## Outside articles, "כתבות חיצוניות" (T80)

Last, as on the wiki; basketball only until T81. None: no section. The archive's name is left out; links in the prose are not articles.

## Data rules

What the API's fields mean: `openapi.json`; rules of every page: `api.md`.

- **Took part:** football, started, came on, or has a goal or assist (69 old lines have no starter flag); basketball and volleyball, `played`. A person counts once a game. `לא ידוע` is not a player.
- **Number:** worn in most games, a tie to the earliest.
- **Captains:** the season page's (basketball, volleyball) and anyone captain in more than 5 games (the wiki's `שליפת קפטנים`); football has only the second.
- **Top scorer:** most goals or points, above 0; a tie marks all.
- **Clean sheets** go to the goalkeeper who started, at a shown 0; an own goal is nobody's.
- **Coaches:** from `officials`; each result by the site's rule, so the records add up to the hero's. A head-coach role in the season page's staff text is dropped.
- **Short lineups:** a game with a result, not awarded, with under 11 / 5 / 6 Maccabi lines.
- **Tables:** `window` is Maccabi with 3 above and 3 below, the first 7 in places 1 to 3, the last 7 near the bottom (`domain/league_table.py`); `place` is the row's position, never sorted again.
- **Numbers:** totals add every stored value, so "all" equals the hero's record and a team's total is never below its players'.
