# Season page: `/<sport>/seasons/<slug>`

The reader sees a hero (month span, the season as `<h1>`, the official-game count, a yellow titles box only when a title was won), the title shelf, the collectibles, the squad, the tables, the games list, previous / next seasons, and the table of contents.

- **Official games only (D82).** Win percent is over all official games; basketball per-game figures average over scored games (`games - no_result`); a ratio with a 0 denominator shows `–`.
- **The shelf is the API's `achievements`**, already official and in order; the front end has no rule of its own. A second-tier win reads "עליית ליגה" and counts in the box (D151); a cup played twice shows its year ("גביע המדינה 1966/67"). The round corner badge is only on won cards (D119).
- **Not built yet:** the breadcrumb's sport and "כל העונות" (muted "(בקרוב)"); shelf cards are not links.
- **Previous / next season:** by position in the sport's list, never label arithmetic (football jumps 1976/77 to 1993/94).
- **A season with titles and no games:** the shelf, no count, span or facts, the muted line "אין משחקים ידועים לעונה זו", no collectible tiles (items belong to games).

## Games list (D105)

- **Tabs by kind** (ליגה, גביע, בינלאומי, יתר המסגרות), only the kinds the season has. Each panel has a stable id: loading the page with that `#` opens the tab; choosing a tab writes nothing.
- **Card:** the whole card links to the game. Home team on top, each score beside its team (`conventions.md`); Maccabi on top when neutral, radius or unknown, not written on the card (D120). The winner's row is bold, with "(ט׳)" / "(בפנ׳)" after a technical or penalties win. Bottom edge: yellow win, navy loss, gray draw or none. Screen readers get "3:2 ניצחון" (Maccabi first), or "תוצאה לא ידועה".
- **Title game:** the trophy before Maccabi's name, its words only for screen readers (owner, 2026-12-24, D119).
- **The title bar folds (D110):** a button inside the `<h2>`; the server sends the section open and the button replaces the bar's face at hydration, so nothing jumps. Closed: the games' count. Closed state and open tab are kept per visit (`useRouter().bfcacheId`): only Back and forward restore them. Without scripts everything is open.

## Collectibles, "פריטי אספנות" (T68, D150)

First section under the shelf, above the squad; only when the season has games. The four group tiles of the opponent page (`pages/opponent.md`), each "(בקרוב)" until T57. A fifth tile, "שירי העונה", comes last: `song_count` as its number, linking to the songs page filtered by sport and season, so the number is what that address lists. At 0 songs it is left out. A season with songs but no games shows no section. Its bar folds; once T57 knows the total, it is the closed bar's count. First contents entry (phone: "אספנות"), none under it.

## Squad (D103, D104)

Official games only; the bar folds like the games list's (closed: the player count); position rows do not fold.

- **One card at every width** (owner, 2026-12-22): the number as a box on the corner. A player is a card or in the few-games line, never both.
- **Number:** none when unknown; 0 is a real shirt in basketball. A zero stat is left out; one is in words ("שער אחד").
- **Unknown goals:** none known all season: games only, no top scorer. Recorded in under 80% of the games (D153): no top scorer, a muted line says so. A `*` after a card's goals (some game's scorers unknown) has a note under the squad.
- **Few games:** two or more players of a position with up to 3 games, beside others with more, share one line; the top scorer keeps a card.
- **Icons** (captain, home player, naturalized, foreign) come from the profile: no profile, no icons; the legend lists only what the season shows; screen readers get the names.
- **Staff card:** a row per head coach in date order with his record (no draws in basketball and volleyball), other roles as label and names.
- **Missing data:** no lineups, the staff card only; no staff, no staff card; neither, no section. Short lineups (`lineups_partial`): a muted line "לפי ההרכבים הידועים".

## Tables, "טבלאות" (T78, D161)

After the squad; folds like it, no count on the closed bar, one contents entry. No table: no section. A season with no games still shows it.

- **At most 7 rows, never a full table** (owner, 2026-12-26): no button, no "more". Maccabi's row is yellow and bold; other teams link to their opponent page when we have one.
- **Tabs** by competition, league first; one table, no tabs. A second table of one competition is named by its stage alone. A navy strip names the stage and a pill "מקום 2 מתוך 8" ("מתוך" left out when the table starts above place 1).
- **Phone:** goals, baskets and small points are dropped, heads are short (screen readers get the full words); never sideways scroll.
- **Headings:** "ירדו ליגה" only in a league, "למשחקי מבחן" for test games; elsewhere "לא העפילו" (and "העפילו" above). Season still running: "מקומות הירידה", nothing above.
- **Unknown is "–"**, points never worked out; a withdrawn team keeps its row. Notes stand under the table, all of them.

## Leaders, "שיאנים" (T42, D143)

After the tables: a card per stat, tabs by kind (כל הרשמיים first), official games only; the block is shared with the opponent page.

- **Unknown is not zero:** a list with no recorded game is left out and a note names it; a partly recorded one says "לפי X משחקים מתוך Y". No list in "all": no section.
- **Ties share a place;** every row in place 1 is yellow. "עוד" / "פחות" move focus to the button that stays.
- **Not enough data (D153):** a list recorded in under 80% of the kind's games is not ranked; a muted line names it ("אין מספיק נתונים לדירוג"). Not the player page's rule (half, D115).
- **Phone:** cards swipe inside the block; two columns from 40rem, four from 60rem.
