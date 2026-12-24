# Data pipeline

Status: current, after T01, T07, T15, T12, T29, T30, T35, T36, T37 and T43 (D55–D63, D82, D83, D94–D96, D100–D103, D106, D109, D111, D112). Python project in `backend/` (uv, Python 3.14,
package `maccabipedia`); the read API (T04) shares it, see `api.md`. Wiki is only read, never written (D51).

## Folders

```
backend/src/maccabipedia/
  cli.py                 mp-data export | build | check
  paths.py               repo_data_dir() (the checkout's data/), default_data_dir() (MP_DATA_DIR, else the checkout)
  console.py             use_utf8_output (shared by both commands; the API never imports cli.py)
  api/                   the read API, mp-api serve | openapi (api.md)
  text/names.py          decode_entities, canonical_text, match_key (D45), fixture_text (a dash before a game number, D121)
  cargo/                 client.py (paged, checked), config.py (seasons, tables), snapshot.py
  domain/                enums, models (Pydantic), rules, shelf, season_slug: what the build and the API share; imports nothing from dataset/ or api/
  dataset/               ids, build (orchestrates), output (write beside, swap, recover, fall check), refusals (refusals.txt rows), validate
  dataset/tables/        one module per output table (games, seasons, venues, teams, competitions, achievements, people, lineups, events, player_lines, periods, officials; game_rows, player_rows, boxscores, profiles, season_pages, squads and common are shared helpers); no file access
data/
  raw/cargo/manifest.json, games/{f,b,v}_games/<1976-77>.json,
  achievements/{f,b,v}_achievements/<1976-77>.json,
  lookups/{f,b,v}_{opponents,stadiums,competitions}.json,
  players/{f,b,v}_players/<1976-77>.json,
  lookups/{f,b,v}_profiles.json, season_pages/{b,v}_season_pages.json,
  lookups/{f,b,v}_title_games.json
  ids.json                                         the ID registry
  static.new/, static.old/, ids.json.new           only while a build runs or crashed (git-ignored)
  static/manifest.json, seasons.json, venues.json, people.json  shared
  static/<sport>/teams.json, competitions.json, achievements.json, profiles.json, (basketball, volleyball) season_captains.json, season_staff.json, games/<1976-77>.json,
    lineups/, officials/ and (football) events/, (basketball, volleyball) periods/, player_lines/, per season
```

Everything in `data/` is committed.

## Commands (run from `backend/`)

| Command | Does |
|---|---|
| `uv run mp-data export [--refresh]` | Fetches missing raw files from Cargo (all with `--refresh`) |
| `uv run mp-data --data-dir <dir> export --seasons all` | The whole wiki, outside the repo (below) |
| `uv run mp-data build [--accept-fall]` | Raw to `data/static/` and `data/ids.json`, checked before it replaces the old data (below). `--accept-fall` lets a real fall in the season pages' captains or staff through |
| `uv run mp-data --data-dir <dir> build --dry-run` | Build with every refusal listed (below) |
| `uv run mp-data check` | Validates `data/static/` alone |
| `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest -n 6 --dist worksteal` | Quality gate |

`--data-dir` defaults to `$MP_DATA_DIR` (empty counts as unset), else `<repo>/data`; `mp-api serve`
reads the same variable. `refuse_inside_repo` always uses the checkout, never the
variable; the tests point it nowhere (D111). A second `export` without `--refresh` makes no requests; a second `build` changes no byte.

## Safe build (T36, D109)

- **Order:** write `static.new/` and `ids.json.new` (never into the live `ids.json`), check `static.new/`, swap `static` to `static.old` and `static.new` to `static`, replace `ids.json` in one atomic step (a failure undoes the swap), delete `static.old/`. A build that fails before the swap changes nothing; a dry run swaps even after a failed check, since that is its purpose.
- **Crashes** (`output.py` holds the table): the next build runs `recover` first, putting `static.old/` back if `static/` is missing and deleting the leftovers. After a crash between the swap and the registry replace the data is new and the registry old; the same raw files give the same IDs, and the static up-to-date test stops that state from being committed.
- **Windows:** a folder cannot be renamed while a program has a file in it open or a terminal stands in it; a refused rename is retried for 2 s, then the old folder is put back and the error names the folder to free. Failing to delete `static.old/` is only a warning.
- **Fall check:** counts, per sport, the seasons with a captain and with staff (`season_captains.json`, `season_staff.json`), new against the `static/` being replaced, printed as "season pages, basketball captains: 3 seasons (was 3)". Fewer than half stops the build before the swap; `--accept-fall` lets it through (a renamed wiki template parameter looks the same, so check the wiki first). No manifest field. Committed data today: basketball captains 3, volleyball captains 1, staff 2 (whole wiki 74 / 22 / 32; basketball pages fill no staff). It compares counts, so growing from the slice to the whole wiki passes.

## The whole wiki (T12, D100, D101)

- **Export:** `export --seasons all` (default `slice`: the seasons in `config.py`) asks each games and titles table for its seasons and counts, stops on a label that is not `YYYY` / `YYYY/YY`, and refuses the repo's own `data/`. The manifest is saved after every file (write, then rename), so a killed run resumes without refetching finished files; to refetch one table, delete its files. Counts are compared with `COUNT(*)`; a file that differs is refetched.
- **Where:** a folder outside the repo (we keep one beside it, `maccabipedia-full-data/`, for later tasks), started from a copy of `data/ids.json`. Its IDs are throwaway: two runs may number new keys differently.
- **Measured (2026-12-22):** 8,729 games (football 3,577, basketball 3,663, volleyball 1,489), 232,744 player rows; 373,910 rows in 1,043 files (1,050 with the squad files of T30), about 1,085 requests, 25-30 minutes; raw plus static plus IDs 176 MB on disk, 8 MB packed by git; largest file 2.5 MB (`people.json`). Build 55 s, peak 770 MB (not measured again). After T43 (2026-12-24, D112): start of the API 6.7 s (was 20.6; the load 4.3 s, was 18.8), `mp-data check` 6.0 s (was 14.6); the start's memory was 470 MB and was not measured again.
- **Dry run:** `build --dry-run` needs a folder outside the repo. Strict and dry-run builds run **one path** and list the same problems; each stage leaves out the refused row and what hangs on it (a refused game's player rows go with it). Difference: the strict build writes nothing on a problem and stops right after the read stage when that finds any (a damaged raw file only causes misleading follow-on problems); the dry run goes on, writes `static/`, runs the check, writes every refusal and warning to `<dir>/refusals.txt` (tab-separated: kind, stage, table, page ID, page name, text; `dataset/refusals.py`) and exits 1 if any refusal.
- **Refusal rules (D100):**
  - Cargo sends digits-only text as a number (`1937`, `2000`); text columns are read through `numeric_text` in `tables/common.py`.
  - Blank `HomeAway` is null (22 football games, 1923-1943); any other unknown value is refused.
  - Hour typos (`21"00`, `20L00`, `2000`) are read as the time they mean, with a warning. A game date more than a year outside its season's years is refused; outside the label's own years but within a year is a warning. Seasons sort by first year, then last (`1955` before `1955/56`).
  - A volleyball player row with no name, number or points is dropped with a warning; nameless with a value is refused. Goals of type 13 (disallowed) are not stored, like type 8.
  - A game competition with no unique lookup row refuses its games, except `NO_LOOKUP_UNOFFICIAL` (football `ידידות`, `משחקי הבכורה`). The four flags of **every** lookup row are checked, used or not.
  - Achievements: `edition` (`1966/67`) is the entry's own `Season` when it differs from its page's label; key `(season, competition, edition)`; a repeat without an edition is allowed only on a season page over two years (football 1966/68, basketball 1958/60). A season with titles and no games (football 1937/38, 1943; volleyball 1972/73, 1985/86) is kept.
  - Volleyball's lookup keeps its name in `CurrentName`.
- **Refused for now (Q1):** the four volleyball competitions `ליגה א`, `ליגה ב`, `ליגה ארצית`, `מגן ההתאחדות` have no lookup row, so the build refuses their 7 title entries and 1 game. The wiki is not edited for this (owner); our build gets a rule when the full data is committed (D100).
- **Left on the wiki (warnings, stop nothing):** goals that do not add up to the score in 114 football games, periods in 42 basketball and 4 volleyball games, 9 empty player lines, 5 hours, 9 dates outside the label.

## Raw snapshot

- Exactly what Cargo returns (still HTML-escaped), one file per games table and season,
  and one per achievements table (`Achievements`, `Basketball_Achievements`,
  `Volleyball_Achievements`) and season (`Season='<label>'`),
  named in lowercase with a sport prefix (f football, b basketball, v volleyball),
  one per lookup table (opponents, stadiums, competitions, for each sport), and one per
  players table and season (T15, below). Nothing after `export` calls the wiki.
- Every column of the table is fetched (`cargofields`) plus `_pageName`, `_pageID`, so
  adding a field later needs no re-export.
- Client: stdlib `urllib`, generic User-Agent `maccabipedia-new-site-exporter/<version>`,
  sequential, 1 s apart, paged by 500, 3 attempts. A response must be 200 with JSON; the
  body of a failure is logged.
- `raw/cargo/manifest.json`: per file the table, sport, season (null for lookups),
  fields, query, rows and sha256, plus exporter version and time. Only `path` is renamed; `table` and `query` keep the Cargo table names. The build reads only
  the files the manifest lists, never `cargo/config.py`.

## Static JSON

| File | Fields |
|---|---|
| `seasons.json` (shared) | `id, label, start_year` |
| `venues.json` (shared) | `id, name` |
| `<sport>/teams.json` | `id, name, country, wiki_group` |
| `<sport>/competitions.json` | `id, name, current_name, is_league, is_cup, is_international, is_official, shelf_rank` (null when on no shelf) |
| `<sport>/achievements.json` | `season_id, competition_id, edition` (null unless the wiki gives the entry's own year, D100), `result` (null = unknown or running), `wiki_page_id, wiki_page_name`; sorted by `(season_id, competition_id, edition)` |
| `<sport>/games/<season>.json` | see `games.md`; same fields for every sport |
| `people.json` (shared) | `id, name, is_stub, stub_sport` (D95) |
| `<sport>/lineups/<season>.json` | `game_id, line, side, person_id, number, starter, captain, goalkeeper, played`: the same columns in every sport (D60) |
| `football/events/<season>.json` | `game_id, line, event, how, minute` |
| `basketball/player_lines/<season>.json` | `game_id, line, minutes, points, two_made, two_att, three_made, three_att, ft_made, ft_att, rebounds, assists, steals, blocks, turnovers, fouls` |
| `volleyball/player_lines/<season>.json` | `game_id, line, points` |
| `<sport>/periods/<season>.json` (basketball, volleyball) | `game_id, kind, number, maccabi, opponent` |
| `<sport>/profiles.json` | `person_id, position, home_player, naturalized, foreign, foreign_name, birth_date, death_date, birth_city, birth_country, height_cm, foot, wiki_page_id, wiki_page_name`; `position` is one integer enum across sports (D102); the personal details are in "Squad data" |
| `<sport>/season_captains.json` (basketball, volleyball) | `season_id, person_id` |
| `<sport>/season_staff.json` (basketball, volleyball) | `season_id, line, name, role`: names only, no person IDs |
| `<sport>/officials/<season>.json` | `game_id, person_id, role, side`: head coaches only, from the raw games' `CoachMaccabi` / `CoachOpponent` |
| `manifest.json` | format version (2), raw manifest sha256, row counts per file, `file_sha256`: the SHA-256 of every other static file by relative path |

- Table-shaped: one row per record, references by ID, UTF-8, LF, indent 2, rows sorted by
  `id` (games by `played_on`, then `id`). Postgres later loads each file as a table.
- Shared across sports: seasons (same span), venues (a hall is one place). Per sport:
  teams, competitions, games (a club's football and basketball teams differ; D59, D62).
- No `sport` field in any row; the folder is the sport.
- Achievements keep the wiki's facts, unofficial entries included; `won` is not stored (D58).
- Names are decoded once; the display name comes from the sport's lookup when exactly one
  row matches, else from the game's value.

## ID registry (`data/ids.json`, D57)

| Kind | Key |
|---|---|
| game | `game:wiki:<_pageID>` |
| season | `season:1976/77` |
| venue | `venue:<match_key>` |
| team | `team:<sport>:<match_key>` |
| competition | `competition:<sport>:<match_key>` |

- One ID space for all kinds and sports, so an ID alone names a record (URLs, the future
  `entities.id`). The registry returns an existing ID; new keys get the next IDs in
  sorted key order, so the result does not depend on file order.
- IDs are never changed or reused. Commit `ids.json` with the data.
- Known limit: the registry refuses two keys sharing an ID; merges (D57) need that
  lifted, planned in T11.

## Adding a season

1. Add it to `cargo/config.py` (sport and label); this also fetches its achievements.
2. `uv run mp-data export` (fetches only the missing files).
3. `uv run mp-data build`. It stops, listing by `_pageID`, any unknown enum value, bad
   hour, contradicting awarded score or `ResultOpt` mismatch; a new value is a decision
   (`decisions.md`), not a silent null.
4. Run the quality gate (no test needs rewriting: none pins a committed game, D111); commit `data/raw/`, `data/static/`, `data/ids.json`.

## Players, events and periods (T15, D94–D96)

- **Export:** each sport's players table (`Games_Events`, `Basketball_Player_Game_Events_Summary`, `Volleyball_Players_Game_Events`; `SportConfig.players_table`) has no season column, so it is queried by `_pageID IN (…)` for that season's raw games, in chunks of 60, `order by=_pageID,_ID` (the wiki's order breaks minute ties); raw to `raw/cargo/players/{f,b,v}_players/<season>.json`. Periods and coaches are already in the raw games.
- **People (D95):** keys `person:<sport>:<match_key>` (Maccabi players, coaches) and `stub:<sport>:<match_key>` (opponents); the wiki's disambiguator stays in the name (`טל בן חיים (החלוץ)`).
- **Lineups:** keyed by `line`, unique per game. Football: one row per player with any event, `played` null, `goalkeeper` from the wiki's subtypes 111 (starter) / 211 (bench), number 0 and negative = null, event-only lines `starter` null. Basketball: `starter` null for a whole side with none flagged, `played` from `IsPlayed`, `goalkeeper` null, number 0 kept, negative null. Volleyball: `Team` 2 is the opponent, `starter` null, a duplicate name with two numbers kept as two lines. Awarded games have no player rows.
- **Events:** goal / assist / yellow / second_yellow / red / sub_in / sub_out; `how` penalty / own_goal / header / free_kick / null (goal subtypes 30–39 are one known table; only 32 header, 33 own goal, 34 free kick and 35 penalty set `how`); minute 0 becomes null. A goal comes from type 3 only (a penalty goal's companion row is not a second goal). An unknown type or subtype stops the build, listing page IDs.
- **Player lines:** basketball null points with minutes become 0; volleyball null is 0 when any player of the side has points, else null for the whole side (names-only seasons).
- **Periods:** half / quarter / overtime / set / golden_set. Written only when every period of the game is known and they add up: to the score in basketball, to the sets count and the points totals in volleyball; `TotalSets*` leaves the golden set out and `TotalPoints*` includes its points (measured on the wiki's 5 golden-set games), and the check does the same. When they do not add up (e.g. basketball 52234's halves) no periods are written and the build warns; it never fails on them, nor on goals that do not add up.
- **Validate** adds: references resolve; `line` unique per game; events and stat lines point at a line; enums in range; period numbers contiguous, at most one golden set.

## Squad data (T30, D102, D103)

- **Export (read only, about 10 requests):** each sport's profile table whole (`Profiles`, `Basketball_Players`, `Volleyball_Players`) to `raw/cargo/lookups/{f,b,v}_profiles.json`; the wikitext of every basketball and volleyball season page (`api.php`, `prop=revisions`, 50 titles a request) to `raw/cargo/season_pages/{b,v}_season_pages.json` (`_pageID`, `_pageName`, `wikitext`; a pseudo-table `season_pages` in the manifest). Football pages are not fetched: no staff or captain in any.
- **Matching:** Maccabi people only (`person:` keys, coaches too), same sport, the page name without its prefix, by `match_key`. No match is no row and one warning per sport with the count; two pages for one key stop the build. Whole wiki: football 798 of 989, basketball 405 of 440, volleyball 269 of 283.
- **Positions:** the wiki's `MainPosition` codes map to one enum (`domain/squad.py`): football 1-4 goalkeeper, defender, midfielder, attacker; basketball 1, 3, 5 guard, forward, center; volleyball 1-5 libero, outside hitter, setter, middle blocker, opposite. Empty is null; an unknown code is null with a warning.
- **Season page text:** `קפטן` / `קפטנים` (commas) and `צוות מקצועי` (`name^role`, commas), parsed in `tables/season_pages.py`. A captain not in the season's lineups is a warning and left out. Staff exist only in volleyball pages (33 of 53 seasons); the head coach comes from the games, so a staff row with a head-coach role is dropped in the API. Football captains are derived from the lineups (`games.md`).
- **Check:** `dataset/validate_squad.py`: the people exist and are Maccabi's, one row per person and per page, a position belongs to its sport, rows sorted; captains and staff point at existing seasons. The squad files are new; `people.json`, `ids.json` and every other file stayed byte-identical.
- **Personal details (T29):** read from the same profile rows, no new request. Texts through `canonical_text` (`ארה&quot;ב`), empty is null; `foot` (football only) is the wiki's `PreferFoot` code, 1 right, 2 left, 3 both. `birth_date` / `death_date` hold only what is known: `1987-07-25`, or `1909` when `DoB__precision` is 3 (year only: 17 births, 4 deaths); any other precision or shape stops the build. `height_cm` is whole cm from 100 to 250, else the build stops. A page stored twice (21) whose rows differ in a detail (only דוד פריש, birth year) gets null there with a warning; a differing position or flag still stops the build. `FORMAT_VERSION` stays 2 (no new file, and the models have no defaults, D112). Other profile facts stay unread.
- **Not stored:** captains from the lineups, games played, numbers, top scorers: derived (D58, D103).

## Title games (T35, D106)

- **Export (read only, 3 requests):** each sport's wiki category `משחקי זכייה בתואר (כדורגל / כדורסל / כדורעף)` (`SportConfig.title_games_category`) by `api.php list=categorymembers` (`category_members`: 500 a page, follows `continue`) to `raw/cargo/lookups/{f,b,v}_title_games.json`, rows `_pageID`, `_pageName` sorted by ID. One file per sport, not per season; manifest table `title_games`, season null. In both scopes (`slice`, `all`); a changed category name refetches.
- **An empty category stops the export** (a missing one also answers 200 with no members), as does a member that is not a page (games moved to a subcategory): nothing is written, so a badge never vanishes quietly. The build likewise stops on a sport whose file is missing or empty.
- **Build (`tables/title_games.py`):** a game is a title game when its page ID is in its sport's file; `won_title` is written on every game (`games.rows_by_season`). Members that are not among our games are one warning per sport with the count (slice: 70 of 73 in football).
- **Gaps list (warnings, for the owner):** a won title (`shelf.is_won`, unofficial too) of a season and competition (`match_key`) with no marked game, and a marked game with no such title. Slice: 3 (basketball 2011/12 league and `הליגה האדריאטית`, football 1993/94 `גביע לייבו`). Whole wiki: 74 and 3.
- **Output:** `cli.use_utf8_output()` makes stdout and stderr UTF-8 (the warnings hold Hebrew; a Windows console may be cp1252).
- **Slice result:** 14 title games (football 3, basketball 7, volleyball 4); `format_version` stays 2. A whole-wiki export made before T35 needs a new `export --seasons all` for the 3 files (T32): 175 games (73 / 72 / 30).

## Season titles (T07, D83)

- `domain/shelf.py` holds every shelf rule: `SHELF_ORDER` (per sport, the agreed importance
  groups; a competition's position is its `competitions.shelf_rank`), `clean_result`
  (`לא ידוע` and empty become null), `is_won` (the result is exactly `זכיה`), `title_kind`
  (`championship` for a league, else `trophy`) and `season_shelf` (official entries only, by
  rank; the one filter and order, used by the API store and any later store).
- The build dispatches raw files by table (games or achievements). It **stops**, listing all
  problems, on: a competition with no unique lookup row (its official flag is unknown, never
  guessed); an official competition not in `SHELF_ORDER`; a ranked competition that is not
  official; a result that looks like a title but is not `זכיה` (contains `זכי`, `אליפות`,
  `אלוף`, or is `מקום 1`); a season that differs from the file's; the same
  competition twice in a season (unless it has an `edition`, or the page covers over two
  years: D100). A season with titles and no games is kept.
- A competition with title entries but no games is built from its lookup row.

## Quality gate

- `build` and `check` validate: every row parses with its model (`extra="forbid"`);
  identical fields across sports; unique IDs and `wiki_page_id`; every reference resolves
  within the game's own sport; achievements: season and competition exist, key unique, result
  already clean, every official title competition ranked, ranks unique, no ranked competition
  unofficial; the season matches the file and `played_on`; enums in
  range; awarded override pairs agree with `awarded`; row counts match the manifest; the files on disk are exactly the manifest's `file_sha256` keys (a missing, extra or changed file fails, `Thumbs.db` too).
  `build` also checks the derived result against `ResultOpt`. Each file is parsed once, whole; a damaged JSON file is one listed problem and the rest is still checked. The field order is guarded by the hash, the build's own test and `test_static_up_to_date.py`, not by `check`.
- **What the API start covers (D112):** `mp-api serve` runs only the manifest part (`validate.check_files`: manifest, format version, every file's hash) and then parses each file with its model; it does not run the row rules, which are `build`'s and CI's `mp-data check`. It also refuses a single-file table missing from both disk and manifest (`<file>: file is missing (run `mp-data build`)`), and a file that does not fit its model gives one line with the file, the count, the first bad row and field. A season file or table folder missing from both disk and manifest is not noticed, so adding a table raises `FORMAT_VERSION`; row models have no defaults (`conventions.md`). Hand edits that also fix the manifest may start the API with rows that break a rule.
- Tests (932, about 73 s, D111): the raw fixture (48 games, `backend/tests/dataset/fixtures/`) and the **sample** built from it in code (`tests/sample.py`, `build_sample(folder)`: more games, boxscores, titles and profiles) are built once a session by `conftest.py`; the store contract tests and the squad and app tests run on the sample. `test_real_data.py` checks the committed data by invariants only; `test_static_up_to_date.py` rebuilds the committed raw and expects byte-identical `data/static/`. These two (about 35 s and 60 s on the whole wiki) are the only ones that read `data/`. In tests `MP_DATA_DIR` points nowhere, so only `repo_data_dir()` reaches `data/`.

## The first slice (D50-D53)

Source: Cargo, read only; snapshots, not a sync, each record keeping `_pageName` and
`_pageID`. Games carry their basic fields; boxscores (lineups, events, player lines, periods, head coaches) come from T15; referees, videos and media are not built yet.

| Sport | Seasons |
|---|---|
| Football | 1976/77, 1993/94, 2021/22 |
| Basketball | 1976/77, 2011/12, 2025/26 |
| Volleyball | 1976/77, 1997/98, 2022/23 |

Chosen for variety (competitions, home/away/neutral, venues, old seasons with gaps);
1976/77 is in all three sports. 469 games, 7 distinct seasons, 140 venues; about 12.9k lineup rows and 2.8k people. Size now: raw 6.6 MB (5.8 MB of it the players files), static 4.3 MB; the whole wiki is measured above (T12). The slice stays the committed data until the owner decides (D101).
