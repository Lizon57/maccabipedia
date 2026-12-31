# Games

The game record, what is worked out from it, and the traps in the wiki's data. How it is built and stored: `data-pipeline.md`. Squad and player rules: `pages/season.md`, `pages/player.md`.

One game table per sport (`static/<sport>/games/<season>.json`), **identical columns in every sport** (D60, D62). The sport is the folder, never a field. A fact a sport lacks is null. What happened in a game (lineups, events, player lines, periods, coaches) is in separate tables keyed by `game_id`.

## A game record

Types and enums are in `domain/models.py`; the enums are small integers, null = none (D58). What they mean:

- **`kickoff`** is null for unknown and for `00:00`. **`crowd`** 0 and blank are null.
- **`fixture`** is the wiki's `Leg` as shown (`מחזור 33`, `חצי גמר`, `רבע גמר - משחק 2`): nothing cut, spelling variants kept, the series game number stays inside it (D63).
- **`home_away`:** 1 home, 2 away, 3 neutral, 4 radius (our home game moved elsewhere as a punishment; the opponent's punishments are not marked); null when the wiki leaves it blank (22 football games, 1923-1943, D100).
- **`score_*`** is the **played** score in the sport's main unit (goals, points, sets).
- **`penalties`** (football only): 1 won, 2 lost the shoot-out. The wiki has no shoot-out score.
- **`awarded`:** 1 technical win, 2 technical loss. `awarded_maccabi` / `awarded_opponent` override the technical score; both set or both null.
- **`won_title`:** the wiki lists the game in its title-game category (D106): a stored fact, true also for a draw or a loss, never worked out from a final or a table.
- **`wiki_page_name`** is the wiki's exact title, not quote-normalised.

Not stored: the sport, the result, the shown score, the weekday, Cargo's `MatchDay`.

## Derived (`domain/rules.py`, the one place)

- **Result:** `awarded` decides if set; otherwise the higher score; on a tie `penalties`, else draw; no score, no result. A shoot-out decides even when the played score is not level (the second leg of a tie level on aggregate: football 8149, 10045, D100). Volleyball 37467 stays a loss: the golden set is outside the match (D96). The build checks it against Cargo `ResultOpt` (1 / 2 / 3 = win / draw / loss) and fails on a mismatch.
- **Technical score** (D61): football 3:0, basketball 20:0, volleyball 3:0 in sets, unless the override is set (1976 basketball 2:1; the 1950s and 60s 2:0 / 0:2).
- **Shown score:** the awarded score if `awarded` is set, else the played one.
- **0:0** is a real draw in football; in basketball and volleyball it means "never entered": no score.
- **What one player did in a game:** `domain/appearances.py`; which numbers are known: `domain/known.py`; both are the one place.

## Known data traps

- Every string comes back from Cargo HTML-escaped (`בית&quot;ר`); decoded once, when the raw files are read. An error can be an HTML page with status 200; the client checks for JSON.
- `Technical`: football -1 on every row, others null or 1; -1, 0 and null all mean none. `Penalties` -1 = none.
- The score columns of an awarded game hold the **awarded** score, not the played one. The build moves it to the override only when it differs from the default.
- `MatchDay`: football 0 everywhere, volleyball holds the weekday; ignored.
- `Opponent` and `Stadium` on games are quote-stripped. Display names come from the sport's lookup (`OriginalName`) when exactly one row matches, else the game's value. Basketball lookups miss 47 of 70 opponents and 65 of 68 venues, so the fallback is common. `Volleyball_Stadiums.OriginalName` is always null: the name is in `CurrentName`.
- One football game has no `Leg`. Friendlies (`ידידות`) have no `Competitions` row, so all their flags are false.
- `is_cup` comes from Cargo's `Trophy`, which marks only the State Cup and its predecessors: the Toto Cup reads false, so its kind is `other`.
- **Shirt numbers:** 0 is unknown in football and real in basketball (D95); over 99 is a typo and is dropped. 1976/77 football has no number in 97% of the lineup rows.
- **Minutes** are plain integers (93 = 90+3); some goals and cards have none (1976/77, 1993/94), and the wiki lists events by player, not by time.
- **Goals:** an own goal is stored under the scorer's team; a penalty goal has a goal row and a companion row. Football seasons before 1948 often lack scorers (13 seasons), and old players may show 0 where the wiki only lacks the fact (12871, 1929 to 1933): the rule is D152.
- **Basketball:** a stat nobody recorded is stored as 0, sometimes with one stray value (rebounds in 28 games of 1980/81). A team with rebounds 0 on every line and no steals, blocks, turnovers or fouls has unknown rebounds: the build stores null (459 teams, T174). Halves-only games exist (1976/77).
- **Volleyball:** 1976/77 and 1997/98 have no points; 10 old seasons have hand-written squad lists (`סגל=`) nobody reads yet.
- **Names:** placeholders `לא-ידוע-…` stand for unknown players; one name can be on both teams, or twice on a side with two numbers. Only 9 awarded games have player rows: players' totals count them, the game page does not show them.
- 69 old football lines have no starter flag; 17 birth dates and 4 death dates are exact to the year only.
