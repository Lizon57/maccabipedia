# Coach page: `/coaches/<id>` (T135)

A head coach's official games in one branch: "basically like players" (owner). Its blocks and their rules are the player page's (`player.md`) unless said here; the shared ones are in `components/ui/career` and `lib/career`.

## What it shows, by his number of games

| Games | Under the hero |
|---|---|
| 1 | Titles and album when they exist, then the one game's row. The strip is its result, score and titles |
| 2 to 5 | The same, with the career before the games |
| 6 and more | Titles, album, אירועים בולטים, career, משחקי שיא (basketball), כל המשחקים |

- **Hero:** the yellow box is games coached, with a photo when we hold one. Strip: ניצחונות (%), תיקו (football only), הפסדים, שערים / נקודות / מערכות for:against, תארים. Details: תפקיד (מאמן ראשי), birth and death dates, birth place, periods; a missing one has no line.
- **One who also played (T171, 27 people):** two pages, each opening with a card that leads to the other (owner, 2027-01-01, from four mockups; not the wiki's one page with two tabs). It says that page's own games, periods and titles, never summed: a season as both would count twice (אורי חבר, 2 titles). Three periods and more are their number and years; the present tense for one still there; no titles, no word of them.
- **His books** stand after the album (T196, `library.md`).
- **The breadcrumb's "מאמנים" is grey** until the list of coaches (T173).
- **Career:** by season, competition or opponent (15): games, W, D (football), L, win %, for, against, clean sheets (football), then the team totals.
- **כל המשחקים:** the shared list (`opponent.md`), 10 first, no filters.

## Team totals (owner, 2026-12-31)

Sums of Maccabi's players under him. A `*` marks a sum that misses some games, never 0 for unknown.

| Branch | Columns | "–" |
|---|---|---|
| Football (D152) | assists, yellow (without second yellows), red (with them) | Only when no game of the row records it |
| Basketball | assists, rebounds, blocks, steals, turnovers, fouls; every stored value is added | Recorded in under half of the row's games |
| Volleyball | none | |

A stored turnover on a 0-minute line is not summed (דייוויד בלאט, one short of the wiki).

## אירועים בולטים

At most 4, by date; one game is one stop; no fillers.

- Debut ("הבכורה והניצחון הראשון" when it was won).
- A title game: the first championship game, else another title game; never a promotion.
- Biggest win. **Volleyball: the first win** (none when the debut was won), because every 3:0 ties.
- Last game, not for the current coach.

## משחקי שיא

Basketball, 6 games or more: the game with the most points for and against, assists, rebounds, blocks, steals and turnovers (the earliest of equals). An awarded game is no points record; a stat recorded in under half of his games has none.

## Data rules and traps

- **Who has a page:** a head coach of an official game under a real name: 57 football, 26 basketball, 18 volleyball (2026-12-31). Friendlies only is a 404. A player who coached has the same ID on `/players` and here.
- **No known coach** in 60 football, 526 basketball and 157 volleyball games: never guessed.
- **Periods:** a season counts as missed when the branch has known coaches in it and none of the games is his. Leaving and returning within a season does not split.
- **Current:** he coached the branch's latest official game with a known coach. Not the player's rule: a replaced coach has no known season after his last.
- **Titles:** one official game in the season is enough, as for players and on the wiki (owner, 2026-12-31: "for now"), so one game can give several.
- **Profiles:** birth details of a coach with no player profile come from the basketball and volleyball staff tables (`data-pipeline.md`); a player profile wins whole.
- **Links in:** the season's staff card, the game page (team heading, "מאמנים" card), the coach line on `/players`. No page: plain text. An opponent's coach never links.
- **Trap:** on a coach's mention `has_page` is of this page: link with `coachHref`; `playerHref` compiles and is wrong.
- **Known oddity:** a drawn basketball game (9652) leaves צביקה שרף's wins plus losses one short of his games.
- **Scale:** the busiest has 508 games, 10 sent with the page; all of them are 13 KB gzipped (2026-12-31).
