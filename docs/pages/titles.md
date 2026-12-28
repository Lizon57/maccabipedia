# Titles: `/titles` and `/<sport>/titles` (T75)

Owner's choice, version 3 of the mockups (2026-12-27, D173). One answer, `GET /api/titles`, feeds the portal and the three cabinets' shelves, so a number is the same everywhere (`api.md`). The menu's name "תארים" opens the portal, each ball its branch's cabinet; handball is grey, there is no data (`shell.md`). An unknown sport is a 404.

## Portal, `/titles`

- **No branch filter** (unlike the songs portal). Three blocks: the banner, "כמה מכל תואר", "התואר האחרון".
- **Banner:** one slide per branch with the wiki's own celebration photo, a title, a text and a yellow button to that branch's cabinet. A shared block (`components/ui/banner`, with `/songs`) and so the same behaviour: 6 s, arrows, dots, waits on hover and focus, stops with reduced motion, the first slide without scripts. On a tablet its shade reaches further over the photo than the cabinets' (`frontend.md`). Numbers are counted from the data. The title breaks in two balanced lines. **Fixed text:** "הכוכב החמישי" is wrong at football's 30th championship (26 today).
- **"כמה מכל תואר":** a card per branch with a bar per competition; one scale for all three cards, so bars compare across branches.
- **"התואר האחרון":** the newest title on a stage, the six before it beside it (under it on a phone).
  - **Order is the winning game's date.** A title with no marked game is placed by its season's end (30 June; a one-year season 31 December) and shows its season where the date goes, with no result line; the placing date is never shown, because it is a guess.
  - **A title is not always a win:** the toto final of 24.1.2024 ended 0:0 and was won on penalties, so the line says "ניצחון בפנדלים"; a draw or a defeat says "תיקו" or "הפסד", with "מול" for "על".

## Cabinet, `/<sport>/titles`

- A low banner (that branch's photo, built from the same `photo-band` block), then a dark blue cabinet: a shelf per competition, one cup per title, newest first, the season under it, each cup linking to its season page.
- **Five drawn cups** by kind: plate (championship), two-handled silver cup (State Cup), silver bowl (super cup), big-eared gold cup (international), small gold cup (anything else, so a new competition needs no work). Each cup is drawn once and reused, or the 58 basketball championships push the page over 40 KB.
- **Promotions are not counted** here: the wiki's own numbers (football 73, basketball 126, volleyball 29) hold (D174). The season and player pages count them (D151). Volleyball's four are one line under the cups, linked, "ועוד 4 עליות ליגה, שאינן נספרות בתארים"; none, no line.
- Under the case "שיאני התארים" (below); at the foot "עוד ארונות:" links the other branches. On a phone every cup comes before both (T108).

## "שיאני התארים" (T93, D193)

The players with the most titles in the branch: one block, on the cabinet and on top of the players portal's "שיאנים", dark blue on both (the owner's design C).

- The first stands big on a stage, the next six under him, each with his years and his titles by the cup; the title's legend names the cups. "הצג הכל" scrolls everyone in the six rows' room, the leader stays; without scripts, the seven only.
- **One official game in a season earns all its titles**, as on the player page; a note in the block says so. A five-game minimum would drop early players whose lineups are partial (שייע גלזר, 12 titles).
- **Promotions are not counted**, as on the shelves, so the number is the player page's less promotions (no player of the wiki has one today).
- A tie goes to who played more, then name; only one stands on the stage (no branch has a tie at the top today). Nobody with a title: no block.

## Rules and traps

- **Names:** shelves group by the competition's current name, as the player page does; leagues are "אליפות המדינה". A single win in "התואר האחרון" keeps its competition's own name.
- **Season 1966/68** holds a league title and a cup of edition 1966/67: the label is the edition, the link is the page. A season may be one year ("1937") or a range ("1958/60").
- **No game is marked** for many older titles (most basketball leagues before 2025/26): never dropped, never given a date. Two won editions in one season get no game, never a guess.
- **Left out:** runners-up, doubles, top players, unofficial titles, and the wiki's 7 hand-typed handball titles (D173).
- **Shelf rows:** the line under the cups is a repeating background of exactly one row's height, so it holds at 200% text and under a short last row.
- **Limits:** the basketball photo is 740 px wide, a bit soft on a wide screen (accepted). Photos are in the repo until T53 (`public/titles/banner/`; the cache rule in `frontend-checks.md`).
