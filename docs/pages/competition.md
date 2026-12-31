# Competition page: `/<sport>/competitions/<id>` (T134)

"How did we do in גביע הטוטו, and when did we win it": one page per group of names (D140) and branch, official games only. Its blocks and their rules are the venue page's (`venue.md`) unless said here. The breadcrumb's "מפעלים" opens the branch's list (`competitions.md`).

## What it shows, by its number of games

| Games | Under the hero |
|---|---|
| 1 | "עונה אחר עונה", games |
| 2 to 5 | "עונה אחר עונה", מאזן, games |
| 6 and more | Contents list, "עונה אחר עונה", שיאנים, מאזן, משחקים לזכור, games |

- **Hero:** the wins in the yellow box (none: the games), the latest name, then seasons, runner-ups and "כולל גם: …" (the other names), and the record facts.
- **No name toggle** (owner, 2026-12-31): the season table shows each year's name.
- **מאזן** has places only (בית, חוץ, נייטרלי), and שיאנים has no competition tabs.

## "עונה אחר עונה"

- A row a season, newest first: the season's link, that year's name when it differs, the result with a cup when won, the record; 10 rows, then "הצג הכל" (D207).
- A won season has its marked title game: a column of its own from 48rem, under the result on phones.
- **Switch "כל העונות / זכיות"** from 3 wins (owner, 2026-12-31): the wiki's "משחקי זכיה". It is yellow when chosen, on the light ground too, as in the approved mockup: an exception to "blue on a button" (`ui.md`).

## Data rules and traps

- **Who has a page** (owner, 2026-12-31): a group with an official game. A title with no game at all (volleyball `ליגה א`, `ליגה ב`) and unofficial competitions have none, and their names are plain text.
- **One row a season, not per name:** in 1946/47 the title is under הליגה הארצית and the games under ליגה א.
- **Two results in one season** share the row: two editions (football 1966/68) or two results of one competition (basketball 1958/60). Both editions won: no title game, nothing says which game is whose.
- A season counts with a game **or** a result (ליגה ארצית: 1 game, 2 titles). With no games its record is "–", not 0.
- **Runner-up is exactly "גמר" or "מקום 2"** (`domain/shelf.py`): not a semi-final, a group place or "גמר*" (a cancelled final).
- **State Cup, football: 13 runner-ups here, 14 on the wiki:** season "1940" has a lost final and no result entry.
- **"1937/38" and "1938" are two seasons** in the wiki's data: the result is in one, the games in the other.
- **"כולל גם", not "שמות קודמים":** a group may hold other competitions (הליגה האירופית holds גביע אופא and האינטרטוטו).
- **Links in:** the menu, the list's cards, the game page's competition, the season page's games headings. Link by `competition_page_id` / `competition_pages` (the group's ID), never `competition.id`.
- **All games** come in one answer, in the long leagues over D208's line (D217).
