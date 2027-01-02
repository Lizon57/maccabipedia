# Opponents portal: `/opponents` (T58)

The reader sees a banner (a slide a branch, the open one first), the `<h1>`, the three branches and every club with a page (`opponent.md`) as a tile: its record and a link. A column of search and filters stands beside the tiles and stays on screen; on a narrow screen it is one row, and the filters open in a sheet from the foot. The menu's "יריבות" and its balls open it (the wiki has no such item), and so does the opponent page's crumb.

## Owner's choices (2026-12-29)

- Design 3 of five, cards (since T54: tiles) with a filter panel; the regular sliding banner; filters that stay on screen
- **It is the standard for later portals** (the first: `venues.md`). Which filters each kind of page shows: D225.

## Tiles, on every portal (T54)

Two looks, each portal's chosen by `tile` in `page-features.json` (D220): the **scoreboard** (white, numbers in boxes, the first on yellow, one fact) and the **poster** (a square over a drawing or picture, one large number; its words in two columns, D221). Code: `components/ui/tile/`; each page's model fills one `TileModel` (`lib/tile.ts`).

| Portal | Scoreboard: boxes; fact | Poster: ground; number, line |
|---|---|---|
| Opponents, venues | wins, draws, losses; the biggest win | stripes; games, wins and their share |
| Competitions | `competitions.md` | its cup; titles (never won: games), the last title |
| Songs, tickets | none | `songs-portal.md`, `tickets-portal.md` |

- Football always has the draws box; basketball and volleyball only when there was a draw.
- No biggest win in volleyball (the owner: nearly always 3:0), nor when every win is technical. No win: "עוד לא ניצחנו".
- Games with no known result are said in the scoreboard's small line, and left out of the poster's share.

## Filters and drop-downs, on every page (T145)

The owner's look, picked part by part (2026-12-31):

- **Chosen is light blue inside a list or a tile, blue on a button or a tag** (two role tokens, `--color-bg-chosen*`).
- **Every choice is a link**, long lists and the order too (D214); a group of the panel is `<details>`, a drop-down and the phone's sheet a popover: all open without scripts. A list's search and every × need them.
- A long list starts shut and names its choice; it opens in place and scrolls inside.

**A new filter or list takes these, in `components/ui/`; never a second one:**

| Part | For |
|---|---|
| `search-field` | Every search box but the header's: `blue` a page's main one, `thin` inside a list |
| `choice-rows` | A row of a choice: `ChoiceRows` short, `ChoiceList` long with its own search |
| `drop-list` | A button and its list: the order, a single drop-down |
| `drop-row` | Filters as a row of named drop-downs that wraps: the lists of players (`players.md`) |
| `filter-panel/` | A list's search, filters, order and tags: the portals and "כל השחקנים" |
| `sheet.module.css` | The dimmed page and the sheet at its foot; a legend's too, with its own yellow line |

## A later portal

The frame (`components/ui/portal/`), the address (`lib/portal/address.ts`), the filters (`filters.ts`, `rules.ts`) and the model (`model.ts`) are shared. A portal brings its words, its poster's ground and only what differs (a `Portal` object, as in `lib/opponents/model.ts` and `lib/venues/model.ts`). The address names `q`, `sort`, `show` and `sport` are fixed: the filter panel reads them.

`lib/portal/choose.ts` is the engine of every filtered list, players' too: a filter is a rule (what a row passes, which values it offers), and picking, option counts and tags come from it. Another kind of list brings its own table of rules and words (`lib/players/panel.ts`).

**A new filter** (T149): its name in `address.ts` (names only: it is in every page's scripts), its object in `filters.ts`, its rule (`rulesFor`) in `rules.ts`, open or under the fold there; every portal then has it.

## Behaviour

- The web server filters and sorts the whole lists (kept, D132), so only the tiles on screen are sent.
- A filter option's number is what it would leave with the other filters as they are. A branch change keeps the filters where they leave something there.
- With more than the branch chosen, the address ends in `#results`, so a shared link opens at the list.
- A list with one choice is not drawn.
- **The same filters in every portal** (D225): four open, the others under "עוד סינונים", which names what is chosen in it and starts open when something is. "מתי" holds the newest season and the decades: one choice of the two.
- Without scripts a button sends the search.

## Data rules

- Official games only; a tile's numbers are those of the club's own page (a test).
- **The country filter shows only where at least 60% of the branch's clubs have a country** (not basketball): below that it would hide most clubs.
- "כל חוץ לארץ" is every known country but Israel. It counts four British Mandate teams as abroad, though they played in the local competitions: to be asked with T101.
- "גביעים" takes the super cup and the Toto cup too (`other`, D105).
- The win-percentage order needs 5 known results; a club with fewer comes after all the others.
- "בלי הפסד" needs a known result. "משחק גמר" is the game search's stage (`game-search.md`), a series' games too.
- A club with two pages is two tiles until T101.
