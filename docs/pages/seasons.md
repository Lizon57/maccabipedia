# Seasons page: `/seasons` (T09)

The reader sees a banner, the `<h1>`, the three branches, the titles, the decades and the seasons as an album of cards, newest first. The menu's "עונות" and its balls open it. The owner's pick (2026-12-29): the photo album under a banner, then the title filter with title and decade together.

## Address

- `?sport=&title=&decade=&sort=`, defaults left out; `lib/seasons/address.ts` alone knows the names. All three are links. An unknown value opens the default, never a 404. The decades are white tiles, the chosen one light blue (T145).
- **With no title a decade is always open** (the newest by default). **With a title every year comes first** ("כל השנים") and a decade narrows it.
- A branch change keeps the title and the decade where that branch has them; a title it never won becomes "עם תואר".
- **"דאבל ומעלה" and "בלי תואר"** (T200) stand last among the titles. A double is the titles pages' (`titles.md`), by the titles' own years (`edition`): 1966/68 is none.
- **"מהישן לחדש"** (T200) turns the decades too, so the first decade is open at first, not the newest.
- The screen-reader status names branch, title and decade, not only the count: most decades have 10 seasons, and an unchanged text is not read out.

## Cards and banner

- The whole card is the season's link. With no squad photo, its years stand on the club's stripes.
- Under the years: "אלופת המדינה", else "עליית ליגה", else the league stage, else nothing.
- Banner: a slide a branch, the open one first: its newest season with games and a squad photo, else the newest with games. Its words come from the data, unlike the players portal's.

## Data rules

- A season's titles are named, drawn and ordered as on the titles pages (`titles.md`). A promotion is not among them (`promoted` says it), unlike the season page's box (D151).
- A title's button counts seasons, so a cup won twice in one counts once.
