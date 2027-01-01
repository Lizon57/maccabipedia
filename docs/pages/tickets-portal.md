# Tickets portal: `/tickets` (T183, D221)

Every ticket and season card we hold, in one place: a banner (a collage of our own tickets, `pictures.md`), the filter box, then shelves, or one list once anything is filtered. The blocks and their behaviour are the songs portal's: `songs-portal.md`, "What the songs and tickets portals share". No page for a season or a club (owner, 2027-01-01): their collectibles tile and the menu open this one.

- **Filters:** `sport` (football when left out), `q` (opponent, season, the date in several spellings), `season`, `opponent` (club ID), `kind` (ticket, card), `group`, `show`. A branch alone is no filter: it has its own shelves. Changing branch drops the opponent; clearing keeps the branch.
- **Shelves:** the newest season with at least 5 tickets, European nights, season cards, the derby with Hapoel Tel Aviv (by name: its ID differs by branch), finals. A shelf with an "all" link shows the first of what the link opens, so its number is true; finals have no filter, so no link. An empty shelf is not drawn.
- **Tile:** the poster, covered by the middle of the ticket's picture (the owner; a whole ticket over a blurred copy was tried). Opponent and competition, score with its letter, and date; no game in our data: "משחק לא רשום" and the date; a season card: "מנוי", the branch, its season.
- **A press** opens the game's page, where the ticket is shown (`game.md`). A season card and a ticket with no game open the large picture until T186; with no picture stored, stripes and no link.

## Data rules

- `<sport>/tickets` is sent whole and filtered by the web server (D208, D132); the page asks all three branches, for the chips. Kinds: ticket and season card; the other items are not listed.
- **An item counts once,** by any of its seasons or clubs, with or without a picture, so the heading's number is the tile's. Of a ticket for two games, the tile says the one that fits the filters, else the first (the final, on the finals shelf).
- **Group:** league, cups (with the official competitions of no kind, D105), international; friendlies and the like are in no chip (owner).
- A season card has no date: it sorts at the start of its newest season.
