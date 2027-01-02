# Players portal: `/players` (T44)

The reader sees a banner of team photos, the `<h1>`, three branch buttons (football first, no "all branches" view) and three tabs: the current squad, leaders, all players. The menu's "שחקנים" and its balls open it; so does "כל השחקנים" in a player page's breadcrumb (his branch's list). The owner's design (2026-12-27, D185).

## Address

- `?sport=basketball&tab=leaders`, or `tab=all`; `lib/players/address.ts` alone knows the names and which tab has which. Defaults are left out.
- Branches, tabs and choices are links, so Back, sharing and a page without scripts work. A branch change keeps the tab, and the filters only if they leave someone there; a tab change keeps those the new tab has. Search and order are dropped. Only the open tab's data is sent (with a filter on, the other branches' lists are asked too, for their links).
- An unknown value opens the default, a repeated one is read as its first; a value the branch does not have is ignored.

## Filters (T197)

The portals' filters for lists of players (D225), one choice each, over the shared join (`opponents.md`).

| List | Filters | Drawn as | Filtered by |
|---|---|---|---|
| Current squad | home or foreign, plus the order | one row of drop-downs | the web server |
| Leaders | home or foreign, position, "מתי" (who is in the squad now, or a decade); "תארים" in the most titled only | drop-downs | the API, before the top rows are cut |
| All players | the three and "תארים"; under "עוד סינונים" "כמה משחקים", "יש באתר" | the shared panel | the web server |
| Season page's squad | home or foreign | `season.md` | the browser |

- **Home or foreign is one mark, as the icon:** home, else naturalized, else foreign. A player with no mark (half of football's) is in none of the three: the profile does not say.
- **"מתי" picks who is listed; his numbers stay all-time**, which the leaders say under a chosen decade. "בסגל הנוכחי" is the hand-kept list, not who played this season.
- Titles follow the cabinet: a promotion is none, also for "בלי תואר".
- A row of drop-downs has no tags: the chosen button is blue, and a row of more than one filter has "ניקוי". It stands outside the list's wait, so the focus stays on it.
- Ranks and counts are of those left. Nobody: "לא נמצאו שחקנים" and "ניקוי הסינון".

## Current squad

- **Exactly the names of the wiki's hand-kept templates**, `תבנית:שחקני סגל נוכחי בכדורגל` / `בכדורסל` / `בכדורעף`, never worked out from games. So it is as current as the template and the last export.
- **To update it:** edit the template on the wiki (the owner), `uv run mp-data export --only squads` (1 request), `uv run mp-data build`, commit the data.
- A name never vanishes: one who matches nobody is shown by name alone, and the build warns, naming him. Names match by `match_key`, so a wiki suffix such as `(החלוץ)` must be in the template too.
- One with no official game has a tile and **no link**.
- Order: position, then shirt number (none last), then the template's order. The number is the one he was listed with most this season, as on the season page (owner, 2026-12-28); football falls back to the profile's `MainNumber` before his first game.
- "הכי הרבה משחקים" (all-time) orders inside each position, the headings stay, and the games take the height's place.
- One icon a tile. A legend row above the tiles names the icons on screen, with the coach of the latest official game (a link to `coach.md`): an exception to D131 (D186). The season shown is the sport's newest listed.
- Age is counted on the page from the birth date (`israelToday()`); a birth year alone shows none.

## Leaders

- The three drop-downs cover both blocks. Then "שיאני התארים", the same block as in the trophy cabinet (`titles.md`), which the competition tabs do not touch.
- All time, official games. Football: goals, appearances, assists, yellow cards; basketball: points, appearances, assists, rebounds; volleyball: points, appearances.
- **By the player page's rules** (`Totals`, the half rule, "–", `*`), not the season page's: the season rule would rank 277 basketball players for assists, the page's knows 271. A number here equals the one on his page.
- **The cards are the season's and the opponent's block** (`ui/leaders/leader-tabs`; owner, 2026-12-28: one block for one thing, only the data differs): one row of competition tabs for all the cards, a row to swipe on a phone, four beside each other on the desktop. `lib/players/leaders.ts` turns the API's lists into its model. "הצג הכל" and long lists: as in `season.md` (D207, D208). A super cup counts in "רשמיים" only; a kind nobody of the branch has a number in has no tab, and a filter never removes one (an emptied card says so). With no connection each of the two blocks has its failure card. The `*` footnote shows only while a `*` is on screen.
- **"ממוצע למשחק"** (beside the tabs) divides by the **games the stat is known in**, not all his games, and the half rule still hides it; no appearances card. It ranks only who has 50 such games in the open tab, said under the cards: volleyball 20, cup and international 10 in every branch. Measured: 50 leaves 208 football scorers; 20 in those two tabs left some lists with 2 to 8 players.

## All players

- Photo tiles at every width, as the current squad's (T114): no table. A player with no photo has a grey silhouette (most of basketball's).
- Search covers the Hebrew and the foreign name. Position has "ללא עמדה". A decade keeps those who played a season that began in it. The order "הכי הרבה תארים" puts his titles in the tile's second number. 50 at a time.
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
- The birth date is sent, never an age (D116). `search` is `match_key` of both names; the web server filters and sorts "כל השחקנים".
