# Players portal: `/players` (T44)

The reader sees a banner of team photos, the `<h1>`, three branch buttons (football first, no "all branches" view) and three tabs: the current squad, leaders, all players. The menu's "שחקנים" and its balls open it; so does "כל השחקנים" in a player page's breadcrumb (his branch's list). The owner's design (2026-12-27, D185).

## Address

- `?sport=basketball&tab=leaders`, or `tab=all` with `q`, `position`, `decade`, `sort`, `show`. Defaults (football, squad, sort by games, 50) are left out; `lib/players/address.ts` alone knows the names.
- Branches and tabs are links, so Back, sharing and a page without scripts work. A branch change keeps the tab and drops the filters. Only the open tab's data is asked for and sent.
- An unknown value opens the default, a repeated one is read as its first; a position of another branch or a decade nobody played in is ignored.

## Current squad

- **Exactly the names of the wiki's hand-kept templates**, `תבנית:שחקני סגל נוכחי בכדורגל` / `בכדורסל` / `בכדורעף`, never worked out from games. So it is as current as the template and the last export.
- **To update it:** edit the template on the wiki (the owner), `uv run mp-data export --only squads` (1 request), `uv run mp-data build`, commit the data.
- A name never vanishes: one who matches nobody is shown by name alone, and the build warns, naming him. Names match by `match_key`, so a wiki suffix such as `(החלוץ)` must be in the template too.
- One with no official game has a tile and **no link**.
- Order: position, then shirt number (none last), then the template's order. The number is the one he was listed with most this season, as on the season page (owner, 2026-12-28); football falls back to the profile's `MainNumber` before his first game.
- One icon a tile: home, else naturalized, else foreign. A legend row above the tiles names the icons on screen, with the coach of the latest official game (a link to `coach.md`): an exception to D131 (D186). The season shown is the sport's newest listed.
- Age is counted on the page from the birth date (`israelToday()`); a birth year alone shows none.

## Leaders

- On top, "שיאני התארים", the same block as in the trophy cabinet (`titles.md`); the competition tabs do not touch it.
- All time, official games. Football: goals, appearances, assists, yellow cards; basketball: points, appearances, assists, rebounds; volleyball: points, appearances.
- **By the player page's rules** (`Totals`, the half rule, "–", `*`), not the season page's: the season rule would rank 277 basketball players for assists, the page's knows 271. A number here equals the one on his page.
- **The cards are the season's and the opponent's block** (`ui/leaders/leader-tabs`; owner, 2026-12-28: one block for one thing, only the data differs): one row of competition tabs for all the cards, a row to swipe on a phone, four beside each other on the desktop. `lib/players/leaders.ts` turns the API's lists into its model. "הצג הכל" and long lists: as in `season.md` (D207, D208). A super cup counts in "רשמיים" only; a kind with no players has no tab. The `*` footnote shows only while a `*` is on screen.

## All players

- Photo tiles at every width, as the current squad's (T114): no table. A player with no photo has a grey silhouette (most of basketball's).
- The shared filter panel and order (`opponents.md`, T145): position as rows, decades as tiles.
- Search covers the Hebrew and the foreign name. Position has "ללא עמדה". A decade keeps those who played a season that began in it. Sort: most games, name, newest (last game), goals or points. 50 at a time; the count is of the filtered list.
- Unknown is "–", never 0, and last in its sort; ties go to more games, then name.
- Years: up to two spells are listed; more become first to last with "(N עונות)".
- Number 0 is a real shirt in basketball, unknown in football.

## Banner

- The shared block with `/songs`, `/titles` and `/seasons`: five slides, each button opening that season. **A finger swipe turns the slides and stops them, on every portal**: over 40px and more sideways than down; to the right goes on (D187).
- **The words are written by hand** in `lib/players/banner.ts`, numbers included: check them after a new export.
- Banner photos are the wiki's squad photos, synced (`pictures.md`). From 48rem the shade covers the right side, so each slide has a second focus point. Accepted: on a phone slide 4 loses the staff at the ends.

## Not here

Clean sheets in the list.

## Data rules

- Each player's official games are added up once at the API's start (`sport_sums`), so every number is the player page's own; `parts/leaders.py` is not used, its rules are a season's. A test on the whole wiki compares every row and leader with that player's page.
- The birth date is sent, never an age (D116). `search` is `match_key` of both names; the web server filters and sorts.
