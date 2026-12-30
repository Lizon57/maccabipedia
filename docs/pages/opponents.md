# Opponents portal: `/opponents` (T58)

The reader sees a banner (a slide a branch, the open one first), the `<h1>`, the three branches and every club with a page (`opponent.md`) as a card: its record and a link. A column of search and filters stands beside the cards and stays on screen; on a narrow screen it is one row, and the filters open over the whole screen. The menu's "יריבות" and its balls open it (the wiki has no such item), and so does the opponent page's crumb.

## Owner's choices (2026-12-29)

- Design 3 of five, cards with a filter panel; the regular sliding banner; filters that stay on screen
- **It is the standard for later portals** (the first: `venues.md`). Which filters each list shows is T144, their look T145.

## A later portal

The frame (`components/ui/portal/`), the address (`lib/portal/address.ts`), the filters (`filters.ts`, `rules.ts`) and the model (`model.ts`) are shared. A portal brings its words and only what differs (a `Portal` object, as in `lib/opponents/model.ts` and `lib/venues/model.ts`). The address names `q`, `sort`, `show` and `sport` are fixed: the filter panel reads them.

**A new filter** (T149): its name in `address.ts` (names only: it is in every page's scripts), its object in `filters.ts`, its rule in `rules.ts` or the portal's model, and the portal lists it.

## Behaviour

- The web server filters and sorts the whole lists (kept, D132), so only the cards on screen are sent.
- A filter option's number is what it would leave with the other filters as they are. A branch change keeps the filters where they leave something there.
- With more than the branch chosen, the address ends in `#results`, so a shared link opens at the list.
- A list with one choice is not drawn.
- Without scripts the options are links and a button sends the form.

## Data rules

- Official games only; a card's numbers are those of the club's own page (a test).
- **The country filter shows only where at least 60% of the branch's clubs have a country** (not basketball): below that it would hide most clubs.
- "כל חוץ לארץ" is every known country but Israel. It counts four British Mandate teams as abroad, though they played in the local competitions: to be asked with T144.
- "גביעים" takes the super cup and the Toto cup too (`other`, D105).
- The win-percentage order needs 5 known results; a club with fewer comes after all the others.
- A club with two pages is two cards until T101.
