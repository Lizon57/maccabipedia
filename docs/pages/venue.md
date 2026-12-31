# Venue page: `/<sport>/venues/<id>` (T148)

"How did we do in בלומפילד, and which games were there": one page per place and branch, official games only. Its blocks and their rules are the opponent page's (`opponent.md`) unless said here. The breadcrumb's "מתקנים" opens the branch's portal (`venues.md`), and the page's title names the branch (a place can have a page in two).

## What it shows, by its number of games (owner, 2026-12-31)

| Games | Under the hero |
|---|---|
| 1 | Only "כל המשחקים", its one row. The card still opens this page, not the game |
| 2 to 5 | מאזן, כל המשחקים |
| 6 and more | Contents list, שיאנים, מאזן, משחקים לזכור, כל המשחקים |

- **Hero:** the name, then city (the country only abroad, or when no city is known), opening year and seats, each only when known, no "–". The facts add "משחקי בית" (the home tile's number) when there are any. With one game the facts are one: its result and score, "–" when unknown.
- **כל המשחקים** has "place" (its rows filter by it) and the opponents, which link to their pages.
- **Not on it:** other names or a name toggle (one shown name), photos, collectibles, a link between branches, a map. The intro text waits (as T81).

## Data rules and traps

- **Who has a page:** every place the portal lists. A friendlies-only place, an unknown one or an ID that is not the group's is a 404.
- **Links in:** the portal's cards and home tiles, the venue on a game page, the venue column of an opponent's games. No page: plain text.
- **Trap:** a game's `venue.id` is the ID of the name of the time, not the group's. Link only by `venue_page_id` (null: no page), so a friendly's venue links only if the place has a page.
- **"בית" is Maccabi's side in that game, not the ground:** a derby in בלומפילד can be "חוץ".
- The 5-games limit of שיאנים and משחקים לזכור is the API's (`null`), not the web's.
- **Scale:** all the games of the busiest place of a branch are 10 to 27 KB gzipped (2026-12-31): one answer (D208).
- **Shared with the opponent and competition pages:** `components/ui/record-page` (the top: `RecordTop`; the opponent fills `RecordHero` itself, as its numbers follow the chosen name), `lib/record-page` and `api/parts/record_view.py`. A page gives its section ids, columns and addresses.
