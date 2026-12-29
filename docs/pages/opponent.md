# Opponent page: `/<sport>/opponents/<id>`

The reader sees "us against them": a hero, a table of contents (T38's block; the sections of the chosen name), the collectibles, the record by competition and place, the games worth remembering and every game. Official games only, the yellow box included; one request (`api.md`). The breadcrumb's "יריבות" opens its branch of the portal (`opponents.md`). Design A of four, chosen by the owner 2026-12-25 (D141, D142).

- **One page per group of names** (D140): the address ID is the group's. A member ID that is not the group's is a 404, so a club never has two pages. The wiki's groups join different clubs (`הכח רמת גן` with `מכבי רמת עמידר`), so the **name toggle** ("כל השמות" first, then each name with its games) tells them apart; only a club with several names has one.
- **The toggle changes** the box, facts, record table, memory games and games table; not the `<h1>` (the latest name), the country or the collectibles. The country is the only place line: the mockup's city was invented.
- **Who has a page:** a group with an official game, not named `לא ידוע`. Friendlies-only is a 404. Names link here from the game hero (`opponent_has_page`, so a friendly has no dead link), the player page's opponent table and the portal's cards; season cards and adjacent games stay links to a game.
- **Collectibles** (T66, D147): one tile per group, never one per item (a team can have 100+): כרזות, כרטיסים, תוכניות, צעיפים משחק, with the count. Numbers are real counts (T57, D168; `lib/collect.ts`): from 1 up, "(בקרוב)" at none, never 0, never invented (D142); the toggle changes none. No links yet (T69). The title bar total is the sum of the numbers shown, none when no tile has one. Tiles are short on purpose (the owner asked for 66% of the first height, then less): the drawing is sized by the tighter of the tile's height and width so it never reaches the name, and the word by the number is for screen readers only. 2x2 on phones, four in a row from 48rem, no sideways scroll. The drawings name no club, date or sport, so every sport has the same tiles; the number is outlined in the tile's ground colour because it lies over the drawing.
- **מאזן rows are buttons** (a line above the table says so), several chosen together: rows of the same kind add up (league + cup), the two kinds narrow each other (league + בית). They filter only the games table; the record, facts and memory games stay put. סך הכול is chosen when nothing else is. A name change keeps the rows that name has and drops the rest.
- **Memory games** (biggest win and loss, first and last meeting): not with 5 games or fewer, counted on the games shown. The order is by margin, then Maccabi's (for a loss, the opponent's) score, then the latest; technical and unknown scores never qualify. No win or no loss: that card is left out.
- **A game with no known result** counts in "games" only, with a line under the table; its score shows "–". A radius game counts as neutral; an unknown home / away is only in the total and says "לא ידוע".
- **Without scripts** the whole-club numbers and every game show; the toggle, the hint and the clear button are hidden.
- **The games table is drawn only when near the screen** (D164): until then a full-page capture shows it empty, and its height is the same.
- **Back keeps** the chosen name and rows (`useVisitState`, not the address, so a new link starts clean) and the table's place. An empty choice scrolls the games table back to the top (`ScrollRegion`'s `resetKey`; never on the first draw).
- **The link "ל־N המשחקים ברשימה" is not an `#` link**: `ui/links/jump.ts` scrolls and focuses the title and leaves the address alone, because a `#` entry made Back stop on the page. `use-page-toc` uses it too.
- **Phones:** the facts are three columns, the goals column is left out, the toggle scrolls sideways (the second name is cut at the edge on purpose, it shows there is more), the games table also scrolls sideways with its date column fixed.
- **Scale:** the biggest club has 247 games: one page, no paging until T116.

## Leaders, "שיאנים" (T60, T97, D182)

Under "פריטי אספנות", above the balance table: T42's block (`pages/season.md`), bar section with no fold, official games only. It follows the chosen name (the whole group first); balance rows filter only the games. The block is remounted per name, with ids per view, so one name's tab or open rows never land on another's; a new name starts at "כל הרשמיים". No "לפי N משחקים" under a list (owner, 2026-12-28), unlike the season page. No list for the name: no section.

- **Over 30 players:** the page holds 30; "הצג הכל" shows them at once and loads the rest, once. Meanwhile the foot says "טוענים את כל השחקנים…"; on failure (offline too) "הרשימה המלאה לא נטענה" and "נסו שוב", the 30 stay. Closing does not cancel the load. The full list is kept for the visit: opening again and Back ask nothing.
- **Scale:** the longest list is 492 players, about 6.5 KB gzipped: plain rows, no virtual list.

## Data rules

What the API's fields mean: `openapi.json`; rules of every page: `api.md`.

- **Counting is done once per view, in Python** (D134), not in the browser. `games` are shared by all views; `opponent.name` on a game is the toggle's key.
- **The full leaders list** is uncut, over the same view's games. The name is a query so no Hebrew stands in a path, and queries are not logged (D148; one leak: `frontend.md`, Logs).
- **Collectibles** (`parts/collectibles.py`, D168) are once on the page, not per view; a friendly's club counts only if it has a page.
