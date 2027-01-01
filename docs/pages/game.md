# Game page: `/<sport>/games/<id>`

The reader sees a navy hero (breadcrumb, competition line, the two teams with their score boxes, the result in words, a strip of known facts), previous / next links, and under it the boxscore.

- **The competition** in the hero's line and breadcrumb links to its page (`competition.md`); an unofficial one is plain text.
- **Who is home:** Maccabi, unless `home_away` is away. With it null, Maccabi takes the home side and the facts strip leaves the game type out. There is no host / guest label, because home / away is in the facts strip (owner, 2026-12-20, D79).
- **Who won:** from the API's `result` only, no rule re-derived in TS. The winner's score box is yellow, the other outlined; a 3:3 won on penalties fills Maccabi's.
- **Previous / next is drawn twice**, one copy `display: none` per width, so the nav is announced once (D81). It shows an arrow, the date and the opponent; the direction is only heard, on season pages too (an arrow and the season), and the arrow is always at the card's outer edge (the owner, 2026-12-31). With no next game the lone previous link sits on the end side (owner, 2026-12-21); on a phone a lone link, either way, is one line over the whole row, on season pages too (D180).
- **Title badge (D106):** a game with `title` set shows a yellow pill under Maccabi's name, on whichever side Maccabi is, and the words join the `<h1>`. Never read from the result: a lost title game has it.

## Boxscore (D94-D99)

Built in `lib/game/model.ts`, drawn by `components/game/boxscore.tsx`. The team tables of every sport are one `TeamTables`; who is named, linked or unknown is `lib/game/side.ts` (T129). Football: a timeline, then lineups. Basketball: a strip of quarters, then a stat table per team. Volleyball: a strip of sets, then a points table. Legends (incl. "* דקה לא ידועה", volleyball "מערכה שמכבי ניצחה") open from the section's title (D131). An awarded game that was played (9, in all sports) shows its players as any other (the owner, T175), one that was not shows nothing; a game with no boxscore, or with no table or strip drawn, shows one muted line.

- **Timeline layout is computed once, on the server, at 820px with conservative label widths (D97).** The bar never renders narrower. No browser measuring, no label overlap. Minute order beats even spacing: marks are never spread past a neighbour. Placement prefers the later goal on top (owner, 2026-12-24).
- **An assist is shown only when one goal and one assist of that team share the minute**, because the wiki does not tie them. 11 of 10,044 goals are ambiguous and show none; never on an own goal (D122).
- **Unknown minutes:** events sit in a `*` end zone after the last mark, in the wiki's order, with no fill (the wiki lists events by player, not time). A goal without a minute makes the whole bar gray with no lead colours and no chips; no goal or card with a minute, no timeline.
- **Every event is a button opening a small card** (minute, score, a row per player with a word), not a `title` tooltip: touch has no hover (D122). Extra time is a minute above 100 (no flag, D96).
- **Red card:** the one red in the site (D98). A second yellow is a yellow and a red icon side by side.
- **Sort orders are the owner's designs (D99):** football goalkeeper, then number, substitutes by minute on; basketball starters, then minutes, points, number; volleyball points, then number. The wiki's order breaks ties. A team with no known number has no number column. A basketball table always has all its stat columns, "–" where nobody recorded one (the owner, T174).
- A placeholder player name (`לא-ידוע-…`) shows "לא ידוע" (owner, 2026-12-24).
- **Team tabs:** the server renders the phone state (Maccabi selected, the other panel `hidden`); from 48rem or with scripts off every panel shows, so nothing jumps at hydration and no-JS readers get both teams (D99). A team name's word wider than its tab breaks, or a long one scrolls the page sideways (360px, 200% text).
- **Basketball:** a stat the game did not record is dropped (the wiki stores it as 0, D96; the rule: `api.md`, Known numbers). On phones the number, name and points stay in view while the table scrolls sideways (D122).
- **Volleyball:** the golden set never changes the sets count; its cell says who won (D96). "מטעויות היריבה" is `total_points` minus the players' points, hidden below 0 or with points missing.
- **Coaches card ("מאמנים", T64):** a game with no lineup still has its known coach and periods in the API. After the other parts the card lists, for each team with a known coach and no table drawn on the page, team and coach (Maccabi's leads to his page, `coach.md`, as in a table's heading; an unknown or placeholder coach has no line, none at all no card). It asks which tables the sport's own model drew, not the player count: basketball draws none when no stat is known. Where a table shows, the coach stays in its heading.

## The ticket (T182)

The game's collectibles whose picture we hold: today only tickets, the others join the same block by themselves when theirs are stored. 93% of the games with an item have one ticket, so it must not look empty with one.

- **Where (the owner, 2027-01-01):** from 100rem in the free margin at the content's end (left), level with the first section: the start margin is the footnotes'. Under that, one row at one height after the lineups, before the notes. A game with no part drawn keeps it in the content column.
- **100rem and not 96rem:** at 1536 the ticket would be 127px wide, too small to read.
- One kind names itself in the title ("כרטיס המשחק"), several are "מזכרות מהמשחק" with a name under each. No picture is drawn larger than its file.
- A press opens the viewer (T186) on the game's pictures, with no button to the game; one picture has no arrows or count.

## On paper (T151)

- Both teams, one under the other, each under its name; no tab list.
- The football timeline is shrunk whole, with no scroll hint.
- A team's total row prints once; section titles stay with what follows.

## Footnotes (T103)

Sample notes: each team's coach and second named player (`shell.md`).

## Data rules

What the API's fields mean: `openapi.json`; rules of every page: `api.md`.

- One boxscore contract for every sport (D60): a part a sport lacks is `[]` or null. `parts/boxscore.py` turns rows into it, the rules are in `domain/rules.py`.
- Players come in the wiki's order; the page sorts them (D99).
- Periods are empty unless every one is known and they add up to the score (D96).
