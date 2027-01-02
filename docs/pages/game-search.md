# Game search: `/games` (T13)

The reader sees a banner, the `<h1>`, the search as a sentence, the record of the games found, three of them (first, last, biggest win) and their cards, 30 more at a press. The menu's "חיפוש משחק" and its balls open it, and so do the win, draw and loss counts of five pages (`README.md`).

## Owner's choices (2026-12-30)

- Design D of five, the calm one. The wiki's "חיפוש משחק" is a form of 25 fields: many filters, but a page that is no mess.
- **The sentence says only what is chosen.** A chosen part is a blue word; a press opens its choices inside the box (not over the screen), one question at a time.
- **Ten filters:** five "+" words on the line, five behind "עוד". A new filter goes behind "עוד" or to T165. "רשמיים בלבד" is on at first.
- **The banner explains the search** (photos and words of the owner's review, T163): over crowds and celebrations, as a drawing over a squad hides its faces, slides that draw the page's own parts, each with a button that runs its example. Its words and numbers are written by hand (`lib/games-search/banner.ts`); a test counts the numbers again.

## Data rules

- **Stage** (final, semi, quarter, last 16) is read from the fixture's words. **Trap:** `בית הגמר` and `בית חצי הגמר` are groups, no stage.
- **Margin** has its own sizes in each branch (`domain/search.py`). A huge win is also big; a game a shoot-out decided is 0; an awarded one has none, and is no biggest win.
- A club, a competition and a place are their group (D140): found by every name they had.
- A game with no venue, coach, place or stage matches no choice of that filter. The wiki's "unknown coach" is no choice.
- The record counts friendlies when they are asked for. With official games only, a club's numbers are its own page's (a test).

## Counts

- A choice's number is what it would leave with the other filters as they are: its own filter's value is put aside.
- `kind` and `competition` are one pair, `season` and `decade` another: choosing one lets go of the other, so a count puts both aside.
- A long list (clubs, competitions, seasons, places, coaches) leaves out zeros and is asked for when opened: too heavy for every page. A short one shows them disabled; "ברדיוס", and a draw outside football, show only where they have games.

## Behaviour

- **The address holds everything** (`lib/games-search/address.ts`). A bad value is ignored, never a 404. A well-formed ID or season that the branch lacks makes the API answer 404: the web server asks once more without the five filters that name a thing.
- The answers are not kept (`api.md`), so the search needs the API.
- A change of branch keeps the short filters and drops the named ones.
- At most 300 games; there the page asks for another condition.
- Its own box and pills; the search field inside a long filter and the order's list are the shared ones (`opponents.md`, T145).
- Two quick presses are one step of Back (Next's router, as on the portals).
- **Without scripts** the games show; the branch, the short filters (some behind "עוד"), friendlies, the order and "ניקוי" work as links. The long filters need scripts.
- **On paper:** the whole record, and nothing to choose.
