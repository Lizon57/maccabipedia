# Opponent page: `/<sport>/opponents/<id>`

The reader sees "us against them": a hero, the collectibles, the record by competition and place, the games worth remembering and every game. Official games only, the yellow box included; one request (`api.md`). Until T32 a page counts only the nine seasons we hold. Design A of four, chosen by the owner 2026-12-25 (D141, D142).

- **One page per group of names** (D140): the address ID is the group's. A member ID that is not the group's is a 404, so a club never has two pages. The wiki's groups join different clubs (`הכח רמת גן` with `מכבי רמת עמידר`), so the **name toggle** ("כל השמות" first, then each name with its games) tells them apart; only a club with several names has one.
- **The toggle changes** the box, facts, record table, memory games and games table; not the `<h1>` (the latest name), the country or the collectibles. The country is the only place line: the mockup's city was invented.
- **Who has a page:** a group with an official game, not named `לא ידוע`. Friendlies-only is a 404. Names link here from the game hero (`opponent_has_page`, so a friendly has no dead link) and the player page's opponent table; season cards and adjacent games stay links to a game.
- **Collectibles:** four tiles (poster, ticket, programme, scarf), muted "(בקרוב)" with no number until T57 gives data. Never an invented number, not even as an example (D142). A tile shows a number when it has one (0 included).
- **מאזן rows are buttons**, several chosen together: rows of the same kind add up (league + cup), the two kinds narrow each other (league + בית). They filter only the games table; the record, facts and memory games stay put. סך הכול is chosen when nothing else is. A name change keeps the rows that name has and drops the rest.
- **Memory games** (biggest win and loss, first and last meeting): not with 5 games or fewer, counted on the games shown. The order is by margin, then Maccabi's (for a loss, the opponent's) score, then the latest; technical and unknown scores never qualify. No win or no loss: that card is left out.
- **A game with no known result** counts in "games" only, with a line under the table; its score shows "–". A radius game counts as neutral; an unknown home / away is only in the total and says "לא ידוע".
- **Without scripts** the whole-club numbers and every game show; the toggle, the hint and the clear button are hidden.
- **Back keeps** the chosen name and rows (`useVisitState`, not the address, so a new link starts clean) and the table's place. An empty choice scrolls the games table back to the top (`ScrollRegion`'s `resetKey`; never on the first draw).
- **The link "ל־N המשחקים ברשימה" is not an `#` link**: `ui/jump.ts` scrolls and focuses the title and leaves the address alone, because a `#` entry made Back stop on the page. `use-page-toc` uses it too.
- **Phones:** the facts are three columns, the goals column is left out, the toggle and the tiles scroll sideways (the second tile is cut at the edge on purpose, it shows there is more), the games table also scrolls sideways with its date column fixed.
- **Scale:** the biggest club will have about 250 games after T32: one page, no paging.

## Leaders, "שיאנים" (T60, D144)

Under "פריטי אספנות", above the balance table: T42's block (`pages/season.md`), bar section with no fold, official games only. It follows the chosen name (the whole group first); balance rows filter only the games. The block is remounted per name, with ids per view, so one name's tab or open rows never land on another's; a new name starts at "כל הרשמיים". At most 30 rows a list: the head keeps the true count, the foot says "30 הראשונים מתוך N" beside "פחות", and "עוד" goes away. No list for the name: no section.
