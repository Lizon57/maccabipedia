# Season page: `/<sport>/seasons/<slug>`

The reader sees a hero (month span of the official games, the season as `<h1>`, the official-game count, a yellow titles box only when a title was won), the title shelf, the collectibles, the squad, the games list, previous / next seasons, and the table of contents.

- **Official games only (D82).** Facts are in `<bdi dir="ltr">`; none when there are no official games. Win percent is over all official games; basketball per-game figures average over scored games (`games - no_result`); a ratio with a 0 denominator shows `–`.
- **The shelf is the API's `achievements`**, already official and in order; the front end has no rule of its own. The titles box counts cards with a `title`. The round corner badge is only on won cards (owner, 2026-12-24, D119).
- **Not built yet:** the breadcrumb's sport and "כל העונות" are muted "(בקרוב)"; shelf cards are not links.
- **Previous / next season** come with the season's own answer (`previous` / `next`), by position in the sport's season list, never by label arithmetic (football jumps 1976/77 to 1993/94).
- **A season with titles and no games** (none in the committed slice): the shelf, no count, span or facts, and the muted line "אין משחקים ידועים לעונה זו". No collectible tiles either: items belong to games, so nothing could be counted.

## Games list (D105)

- **Tabs by kind of competition** (ליגה, גביע, בינלאומי, יתר המסגרות), only the kinds the season has; one kind has no tab list. The kind is derived from flags, never stored (D58). Each panel has a stable id: loading the page with that `#` opens the tab; choosing a tab writes nothing.
- **Card:** the whole card links to the game. Home team on top with each score beside its team, the second exception to Maccabi-first (`conventions.md`); Maccabi on top when neutral, radius or unknown, and that is not written on the card (D120). The winner's row is bold, a shoot-out winner too; a technical or penalties win has "(ט׳)" / "(בפנ׳)" after the winner. The bottom edge tells the result without red: yellow for a Maccabi win, navy for a loss, gray for a draw or none. A missing score is "–". Screen readers get "3:2 ניצחון" (Maccabi first), and with no score "תוצאה לא ידועה". T13 and T19 reuse this card.
- **Title game:** the trophy before Maccabi's name, its words only for screen readers (owner, 2026-12-24, D119).
- **The title bar folds (D110):** a button inside the `<h2>`; the server sends the section open and the button replaces the bar's face at hydration, so nothing jumps. Closed shows the count of games. The closed state and the open tab are kept per visit by `useRouter().bfcacheId`, so only Back and forward bring them back. Without scripts: a plain bar, everything open.

## Collectibles, "פריטי אספנות" (T68, D150)

First section under the shelf, above the squad (above the leaders or games when there is no squad); only when the season has games. The same four group tiles as the opponent page (`pages/opponent.md`), each "(בקרוב)" until T57. A fifth tile, "שירי העונה", comes last: a record drawing, `song_count` as its number, and the whole tile links to the songs page filtered by sport and season, so the number is exactly what that address lists. At 0 songs the tile is left out (four as before); it is not in the title bar's total (that counts collectibles). Five in a row from 48rem; on phones it takes the whole last row. A season with songs but no games shows no section. Unlike the opponent page its bar folds, as every bar here does; the closed state is kept under `collect-heading`, and once T57 knows the total it is the fold's count. First contents entry (phone: "אספנות"), a part with no entries under it. It counts as a part, so a season with no squad and two kinds of games, or with only staff and one kind, now gets a contents list.

## Squad (D103, D104)

From `SeasonGames.squad`, official games only; the title bar folds like the games list's (closed: the player count); position rows do not fold.

- **One card at every width** (owner, 2026-12-22): the number as a box on the corner. A player is a card or in the few-games line, never both; its legend is made from the cards.
- **Number:** none when unknown, never "לא ידוע"; 0 is a real shirt in basketball. A zero stat is left out; one is in words ("שער אחד").
- **Unknown goals:** goals unknown all season: games only, no top scorer.
- **Few games:** two or more players of a position with up to 3 games beside others with more go in one line under the cards; the top scorer keeps a card.
- **Icons** (captain, home player, naturalized, foreign) come from the profile, so no profile, no icons; the legend lists only what the season shows. Never the only sign: screen readers get the icon names.
- **Staff card:** a row per head coach in date order with his record (no draws in basketball and volleyball), other roles as a label and names. Silhouettes until the photo task.
- **Missing data:** no lineups, the staff card only; no coach or staff, no staff card; neither, no section. Lineups missing or short (`lineups_partial`): a muted line "לפי ההרכבים הידועים".

## Leaders, "שיאנים" (T42, D143)

From `SeasonGames.leaders`, after the squad: a card per stat, tabs by kind (כל הרשמיים first), official games only; the block is shared (`components/ui/leaders/`) so the opponent page can take it.

- **Unknown is not zero:** a list with no recorded game is left out and a note names it; a partly recorded one says "לפי X משחקים מתוך Y". No list in "all": no section, no contents entry.
- **Ties share a place;** every row in place 1 is yellow. "עוד" / "פחות" move focus to the button that stays; only the visible rows are rendered.
- **Not the player page's rule:** a leader can show a number his own page shows as "–" (no half-of-games rule, D115) until T32.
- **Phone:** cards swipe inside the block; two columns from 40rem (container query), four from 60rem.
