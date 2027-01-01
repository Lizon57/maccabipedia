# Pages

What each page shows and why. How the app is built: `frontend.md`, run and checked: `frontend-checks.md`; what every answer follows: `api.md`, `games.md`. Rules every page follows (no red, text roles, URLs, unknown values): `.claude/rules/ui.md`. Owner's choices carry their date.

On a phone the hero's facts bar has three columns (four facts: two and two; the song page: two) (owner, 2026-12-27).

**Wins, draws and losses in the facts bar open their games** (T71, D219) on the opponent, venue, competition, season and coach pages: the game search, under its banner (`lib/result-links.ts`). A thin line marks them, as a phone has no hover. Plain: a 0, goals, percents, and a club's numbers once one of its names is chosen (the search knows the club only).

Every page is server-rendered, works without JavaScript, and per sport changes only its court art (`SPORT_ART`) and, on the season page, its facts; both are exhaustive over `Sport`, so a new sport fails `tsc` until handled. A bad sport, a malformed ID or slug, an unknown or another sport's ID is a 404.

| File | Page |
|---|---|
| `game.md` | Game page and its boxscore |
| `season.md` | Season page: hero, games list, squad |
| `seasons.md` | Seasons page: the album of every season |
| `player.md` | Player page |
| `coach.md` | Coach page |
| `opponent.md` | Opponent page |
| `opponents.md` | Opponents portal; the filter panel later portals take; every page's filters and drop-downs |
| `venues.md` | Venues portal: homes and all places |
| `venue.md` | Venue page |
| `competition.md` | Competition page |
| `competitions.md` | Competitions list |
| `game-search.md` | Game search: the sentence, its filters and counts |
| `song.md` | Song page |
| `songs-portal.md` | Songs portal |
| `tickets-portal.md` | Tickets and posters portals |
| `library.md` | The library and an item's page |
| `titles.md` | Titles portal and a cabinet per branch |
| `players.md` | Players portal: squad, leaders, all players |
| `shell.md` | Header and menu, table of contents |
| `home.md` | The progress board on `/`, until the home page |

A new page gets its own file here and a row above.
