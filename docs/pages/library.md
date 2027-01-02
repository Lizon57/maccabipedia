# The library: `/library`, a page per item `/library/<id>` (T194)

The wiki's "ספריה צהובה", here "הספריה הצהובה": books and films about the club.

## The list

- The portals' banner over a collage of the covers (`pictures.md`), a box with only the two branch chips (`?sport=`, football when left out), then three shelves, newest first: ביוגרפיות, על המועדון, סקירות עונה. No search or filters: 31 items.
- **Tile:** the square poster tile of tickets and posters (owner, 2027-01-01, over whole covers): the cover, name, writers and year. A press opens the item's page.
- **One focus for all covers** in the square (`lib/library/cover.ts`); one per picture is T195.

## An item's page

"Like the profile pages" (owner, 2027-01-01): the player page's hero, shared (`ui/career/profile-hero`), with the cover whole in the photo's place and pages or minutes under it; kind and shelf, name, "מאת …", details (על, בימוי, יצא לאור, הוצאה). Then, each only with something to show:

- A card to the person a biography is about (as T171's card), or to the reviewed season. One who played and coached: the player page (owner).
- "על הספר" ("על הסרט"): the wiki's description; most items have none.
- The rest of its shelf, same branch.

## Data rules

- **Not handled, as no item is such (T194's review):** an item with neither a cover nor a length leaves the hero's card column empty; a volleyball item would be counted in the banner and shown on no shelf.


- **The page's wikitext is the source** (`פריט ספריה`), as the description is only there; Cargo only lists the pages. An item on no shelf or on two stops the build.
- **Unknown writer or length: no line,** never "לא ידוע".
- **"ביוגרפיה", never the wiki's "אוטוביוגרפי"** (owner).
- **Two wiki typos are corrected on our side only** (owner): `corrections/library.py`.
- **The person** is found as a wiki link is (so "כדורסל:" picks between two of one name), else by the one coach of that exact name (אגון פולק has only a coach page).
- **A season over two years is one of ours** ("1966/68"), so it links.

- **The description's links** go by the songs' rule, and to another item, and a bare season ("1976/77") of the item's branch; a year alone is no link (T196).

## Its items on other pages (T196)

"מהספריה הצהובה": the library's own shelf and tile on the player's, the coach's (both pages of one who was both) and the season's page; most have none, and then nothing. **Trap:** a career page loads the shelf with `await import`, or the tile's styles put up to 6 KB on pages with no book, the game page too.
