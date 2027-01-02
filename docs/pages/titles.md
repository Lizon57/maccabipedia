# Titles: `/titles` and `/<sport>/titles` (T75)

Owner's choice, version 3 of the mockups (2026-12-27, D173). One answer, `GET /api/titles`, feeds the portal and the three cabinets' shelves, so a number is the same everywhere. The menu's name "תארים" opens the portal, each ball its branch's cabinet; handball is grey, there is no data (`shell.md`). An unknown sport is a 404.

## Portal, `/titles`

- **No branch filter** (unlike the songs portal); "כמה מכל תואר" has the two filters below. Three blocks: the banner, "כמה מכל תואר", "התואר האחרון".
- **Banner:** one slide per branch with the wiki's own celebration photo, a title, a text and a yellow button to that branch's cabinet. The portals' shared block (`components/ui/banner`). On a tablet its shade reaches further than the cabinets' (`frontend.md`). Numbers are counted from the data. The title breaks in two balanced lines. **Fixed text:** "הכוכב החמישי" is wrong at football's 30th championship (26 today).
- **"כמה מכל תואר":** a card per branch with a bar per competition; one scale for all three cards, so bars compare across branches. A branch's name opens its cabinet too.
- **"התואר האחרון":** the newest title on a stage, the four before it beside it. On a phone the stage is low, its cup beside the words, and the four stand under it two in a row (owner, 2026-12-28).
  - **No buttons** (owner, 2026-12-28): the season links to its page, the score with its words to the game; with no known result the date is the game's link.
  - **With a mouse, from 48rem, a third lower:** the cup beside the words, rows without the 44px finger room. Touch keeps the finger room, and from 48rem the cup over the words.
  - **Order is the winning game's date.** A title with no marked game is placed by its season's end (30 June; a one-year season 31 December) and shows its season where the date goes, with no result line; the placing date is never shown, because it is a guess.
  - **A title is not always a win:** the toto final of 24.1.2024 ended 0:0 and was won on penalties, so the line says "ניצחון בפנדלים"; a draw or a defeat says "תיקו" or "הפסד", with "מול" for "על".

## Cabinet, `/<sport>/titles`

- A low banner (that branch's photo, built from the same `photo-band` block), then three sections under the site's section bar (D203): the case, "שיאני התארים", "מאחורי המספרים" (both below).
- **The case** is white with blue shelves (D202): a shelf per competition, one cup per title, newest first, the season under it, each cup linking to its season page.
- **On a phone** (under 48rem) each shelf is a closed line (cup, name, its latest season, the count) that opens it; from 48rem the shelves do not fold. Back and forward keep what was opened (T108).
  - Without scripts and on paper every shelf is open: the closing is CSS alone.
- **Contents list** (`shell.md`): the cabinet with a line per shelf, "שיאני התארים", "מאחורי המספרים". A shelf's entry opens it on a phone.
- **Five drawn cups** by kind: plate (championship), two-handled silver cup (State Cup), silver bowl (super cup), big-eared gold cup (international), small gold cup (anything else, so a new competition needs no work). Each cup is drawn once and reused, or the 58 basketball championships push the page over 40 KB.
- **Promotions are not counted** here: the wiki's own numbers (football 73, basketball 126, volleyball 29) hold (D174). The season and player pages count them (D151). Volleyball's four are one line under the cups, linked, "ועוד 4 עליות ליגה, שאינן נספרות בתארים"; none, no line.
- No links to the other cabinets (owner, 2026-12-28).

## Filters (T200, D225)

- **"תואר" and "מתי"** over the portal's cards and the cabinet's shelves, one rule for both (`lib/titles/filters.ts`), under the seasons page's names (`title`, `decade`), beside the players' own (`when`, `cup`).
- **"דאבל ומעלה":** every title of a season with a league and a State Cup, or with three titles or more (both lines of "מאחורי המספרים").
- "גביע" is the State Cup. A decade goes by the title's own season. The other blocks stay whole.

## "מאחורי המספרים" (T113)

- Two lines, folding as the shelves: the doubles (a league and a State Cup in one season) and the seasons of three titles or more. A season may be in both; a line with none is left out.
- **Counted by the title's own season, not its page** (1966/68, below).
- The three-title seasons show cup icons and no names (D203); the names are for screen readers.

## "שיאני התארים" (T93, D193, D202)

The players with the most titles in the branch: one block, on the cabinet and on top of the players portal's "שיאנים", the same section on both (the owner's design C, light since D202).

- The first stands big on a stage, the next under him (four, owner, 2026-12-28), each with his years and his titles by the cup; the title's legend names the cups. "הצג הכל", one way (D207), scrolls everyone in the room of those rows and the button, drawn in pieces (D208), the leader stays; without scripts, only these.
- **One official game in a season earns all its titles**, as on the player page; the page does not say so (owner, 2026-12-28). A five-game minimum would drop early players whose lineups are partial (שייע גלזר, 12 titles).
- **Promotions are not counted**, as on the shelves, so the number is the player page's less promotions (no player of the wiki has one today).
- **Filters** (`players.md`): "תארים" under the bar on both pages; in the cabinet the players' three stand before it, and every choice is in its address, under the portal's names. A chosen title **ranks by it alone** (the big number and the bar's words), the small cups stay whole. "גביעים נוספים" takes the super cup in. With a filter that leaves nobody the block stays and says so.
- A tie goes to who played more, then name; only one stands on the stage (no branch has a tie at the top today). Nobody of the branch with a title: no block.

## Rules and traps

- **Names:** shelves group by the competition's current name, as the player page does; leagues are "אליפות המדינה". A single win in "התואר האחרון" keeps its competition's own name.
- **Season 1966/68** holds a league title and a cup of edition 1966/67: the label is the edition, the link is the page. A season may be one year ("1937") or a range ("1958/60").
- **No game is marked** for many older titles (most basketball leagues before 2025/26): never dropped, never given a date. Two won editions in one season get no game, never a guess.
- **Left out:** runners-up, top players, unofficial titles, and the wiki's 7 hand-typed handball titles (D173).
- **The cups' colours are shared** (seasons page and legends too): silver must stand on white and on the dark grounds left (the latest title's stage, which has its own shadow, a season card's cup strip, a chosen pill).
- **Shelf rows:** the line under the cups is a repeating background of exactly one row's height, so it holds at 200% text and under a short last row.

## Data rules

- Grouping is the player page's (`domain/titles.py`: kind, name, order); only the championship's name differs ("אליפות" there).
- Two renamed football leagues match their winning game only by the group; of two marked games, the later.
- The most titled are counted once at the API's start; what a season's players won is `shelf.won_competitions`, shared with the player page: an exception for one player (T109) goes there. `cups` names every kind anyone has, so the legend covers the full list.
