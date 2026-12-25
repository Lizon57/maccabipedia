# Games

Status: current, after T01, T15, T29, T30 and T35 (D56–D63, D94–D96, D103, D106, D113–D115). Slice: 9 sport-seasons, 469 games (football 151,
basketball 207, volleyball 111). Pipeline and file layout: `data-pipeline.md`.

One game table per sport (`static/<sport>/games/<season>.json`), **identical columns in
every sport** (D60, D62). The sport is the folder, never a field. A fact a sport lacks is
null (`penalties` outside football).

What happened in a game (lineups, events, player lines, periods, coaches) is in separate tables keyed by `game_id`: `data-pipeline.md` (Players, events and periods); how the API and page show them: `api.md`, `pages/game.md` (Boxscore).

## A game record

| Field | Type | Meaning |
|---|---|---|
| `id` | int | From the ID registry; one ID space for all records |
| `season_id` | int | Shared `seasons.json` |
| `played_on` | date | ISO. The weekday is **not stored**; compute it (`isoweekday()`, Postgres `extract(isodow …)`) |
| `kickoff` | `"HH:MM"` or null | Null for unknown and `00:00` |
| `competition_id` | int | This sport's `competitions.json` |
| `fixture` | text or null | The wiki's `Leg` as shown: `מחזור 33`, `חצי גמר`, `רבע גמר - משחק 2`. Nothing cut, spelling variants kept. No `match_day`, no `leg` field; the series game number stays inside it (parsed later, with series) |
| `opponent_id` | int | This sport's `teams.json` |
| `home_away` | enum or null | 1 home, 2 away, 3 neutral, 4 radius; null when the wiki leaves it blank (22 football games, 1923-1943, D100) |
| `venue_id` | int or null | Shared `venues.json` |
| `crowd` | int or null | 0 and blank are null |
| `score_maccabi`, `score_opponent` | int or null | The **played** score in the sport's main unit (goals, points, sets) |
| `penalties` | enum or null | 1 won, 2 lost the penalty shoot-out; null none. Football only; no score or per-kick data until game events exist |
| `awarded` | enum or null | 1 technical win, 2 technical loss, null none (the default) |
| `awarded_maccabi`, `awarded_opponent` | int or null | Override of the technical score; both set or both null |
| `won_title` | bool | The wiki lists the game in its title-game category (T35, D106): a stored fact, true also for a draw or a loss; 14 in the slice |
| `wiki_page_id`, `wiki_page_name` | int, text | The wiki's `_pageID` and exact title (not quote-normalised) |

`radius` (4): our home game moved elsewhere as a punishment; the opponent's punishments
are not marked.

Enums are small integers, null = none (D58). Never worked out from a final, a table or a result: `won_title` only as the wiki marks it. Not stored: the sport, the result, the shown
score, the weekday, Cargo's `MatchDay`.

## Derived (`domain/rules.py`, the one place; the API reads it too (`api.md`))

- **Result:** `awarded` decides if set; otherwise the higher score; on a tie `penalties`
  decides, else draw; no score means no result. A shoot-out decides even when the played
  score is not level (the second leg of a tie level on aggregate: football 8149, 10045,
  D100); volleyball 37467 stays a loss, the golden set being outside the match (D96). The build checks it against Cargo
  `ResultOpt` (1/2/3 = win/draw/loss) and fails on a mismatch.
- **Technical score** (D61), as (winner, loser) per sport: football 3:0, basketball 20:0,
  volleyball 3:0 (sets). `awarded_score` returns null when `awarded` is null, the override
  when set, otherwise the default turned to Maccabi's side. The override exists for
  history (1976 basketball 2:1; the 1950s-60s 2:0 / 0:2) and is meant to be editable from
  the front end later.
- **Shown score** (`shown_score`): the awarded score if `awarded` is set, else the played
  score. The played score of an awarded game stays a separate fact, null today.

## Sport rules

| Rule | Football | Basketball | Volleyball |
|---|---|---|---|
| 0:0 | A real draw, kept | Means "never entered": no score | Same as basketball |
| Technical default | 3:0 | 20:0 | 3:0 sets (per-set points, e.g. 25:0, wait for periods) |
| Parts of a game | Goals, cards, substitutions with a minute | Quarters (halves in old games), overtimes, a stat line per player | Sets, an optional golden set (outside the sets count), points per player |
| `penalties` | Cargo `Penalties` | Always null | Always null |

## Squad rules (`domain/squad.py`, T30, D103)

Pure, over **official** games only (D82); the season page and the player page (T29) both use them. What one player did in one game (`took_part`, goals, assists, cards, points, clean sheet) is `domain/appearances.py`, the one place; `squad.py` keeps numbers, captains, top scorers and coaches.

| Rule | Is |
|---|---|
| Took part | Football: started, came on, or has a goal or assist (69 old lines have no starter flag). Basketball, volleyball: `played`. A person counts once a game; his lines' points add up. `לא ידוע` is not a player |
| Number | Worn in most games, a tie to the earliest (the player page lists all, most worn first). 0 is real in basketball, unknown in football (D95); over 99 is a typo and is no number (T29) |
| Clean sheet | A football game with a shown opponent score of 0 goes to the goalkeeper who started; an own goal is nobody's |
| Captains | The season page's captains (basketball, volleyball) plus anyone captain in more than 5 games (the wiki's `שליפת קפטנים`); football has only the second |
| Top scorer | Most goals / points, above 0; a tie marks all; unknown counts for nothing; a player whose every line is null has `scored` null |
| Coaches | Head coaches from `officials`; each game's result by `derive_result` (a shoot-out decides), so the records add up to the hero's |
| Partial lineups | A game with a result, not awarded, with no lineup or under 11 / 5 / 6 Maccabi lines (football / basketball / volleyball) |
| Order | Position, then most games, then most goals / points, then name |

## Player rules (`domain/appearances.py`, `career.py`, T29, D113–D115)

| Rule | Is |
|---|---|
| Goals, cards | A goal event counts unless an own goal; penalties are goals with `how` penalty; a red is `red` or `second_yellow`; an assist is the event |
| Points | Football: goals. Basketball, volleyball: the line's points; unknown in a game when the game has none recorded. A sum with unknown games is flagged and per game counts known games only |
| Other basketball stats | Recorded in a game when 2 or more non-zero Maccabi lines have it; shown in a row when recorded in at least half of its games (D115) |
| Known season | A season with an official game with a full Maccabi lineup; only a missed known season splits a period (D114) |
| Titles | Won official entries of the seasons he took part in (D113) |
| Record | Wins, draws and losses by the result rule above; the percent is of all his official games, as on the season page |

## Known data traps

- Every string comes back from Cargo HTML-escaped (`בית&quot;ר`); decoded once, when the raw files are read.
- Cargo `Technical`: football -1 on every row, others null or 1; -1, 0 and null all mean none. `Penalties` -1 = none.
- Cargo's score columns of an awarded game hold the **awarded** score, not the played one. The build moves it to the override only when it differs from the default.
- `MatchDay`: football 0 everywhere, volleyball holds the weekday; ignored.
- `Opponent` and `Stadium` on games are quote-stripped. Display names come from the sport's lookup (`OriginalName`) when exactly one row matches, else the game's value. Basketball lookups miss 47 of 70 opponents and 65 of 68 venues, so the fallback is common.
- Lookup name columns differ (`Volleyball_Stadiums.OriginalName` is always null, the name is in `CurrentName`); matching on `OriginalName` with the fallback gives the same output for the slice. Revisit when venue details are added.
- One football game has no `Leg` (fixture null). Friendlies (`ידידות`) have no `Competitions` row, so all their flags are false.
- Boxscore traps (T15): football shirt number 0 is unknown but basketball 0 is a real number; minutes are plain integers (93 = 90+3), some goals and cards have none (1976/77, 1993/94), and the wiki lists events by player, not by time; own goals are stored under the scorer's team; a penalty goal has a goal row and a companion row; the wiki stores a basketball stat nobody recorded as 0; placeholder names `לא-ידוע-…` stand for unknown players; one name can be on both teams, or twice on a side with two numbers; halves-only basketball games exist (1976/77); awarded games have no player rows.
- Spelling variants in `fixture` (`שלב הבתים` / `שלב בתים`) are left to the later stages work.
- Squad traps (T30): a shirt number above 99 is a typo (113 for מילאן מצ'באן in basketball 2011/12), dropped since T29; 1976/77 football has no number in 97% of the lineup rows; volleyball 1976/77 and 1997/98 have no points; 10 old volleyball seasons have hand-written squad lists (`סגל=`) nobody reads yet; football seasons before 1948 often lack scorers (13 seasons; T32 sets a rule).
- Player traps (T29): old football players show 0 goals, assists and cards where the wiki may only lack them (12871, 1929 to 1933); T32 needs a rule for them (the links are on since 2026-12-24). A basketball stat is stored as 0 when unrecorded and sometimes holds one stray value (rebounds in 28 games of 1980/81, one player each). 17 birth dates and 4 death dates are exact to the year only; 104 profiles have a death date.
- Cargo can answer an error as an HTML page with status 200; the client checks for JSON.

## Competitions note

`is_cup` comes from Cargo's `Trophy` column, which marks the **State Cup and its
predecessors only**. The Toto Cup (גביע הטוטו) reads `is_cup: false`. Do not treat the
flag as "any cup"; fix at source or in the aliases work (T11) before showing it.
