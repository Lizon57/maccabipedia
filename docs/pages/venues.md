# Venues portal: `/venues` (T146)

The opponents portal (`opponents.md`) for places: the same banner, filter panel and record cards, plus "הבתים של מכבי", a row of tiles above the list. The menu's "מתקנים" and its balls open it.

## Owner's choices (2026-12-29)

- The mockup: https://claude.ai/artifact/TGNMSKRnUE6PPj4cXE78vZ
- A place shows one name only ("היכל מנורה מבטחים" is "יד אליהו"); the search finds its other names too. More exceptions will come (`corrections/same_venue.py`).
- No photos for now: a home tile draws the branch's court.
- A card leads nowhere until the venue page (T148).

## Data rules

- Official games only: a place with none is not listed. One card per place, however many names it has.
- A card says the city (the country only abroad, or when no city is known), then the opening year and seats, each only when known (`data-pipeline.md`, "Venue details").
- The filter "איפה" is home, away or neutral: what Maccabi played there.
- **A home** is a place that was the home court for a whole season, by the league only (D200). A tile says how many official games Maccabi played there as the home team ("867 משחקי בית"), and the tiles are ordered by it. No years (owner, 2026-12-29: a place was the home on and off), and not the number of home seasons: it would be too low.
- The country filter has the opponents portal's share rule, so basketball has none.
