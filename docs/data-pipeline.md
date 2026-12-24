# Data pipeline

Status: current. Python project in `backend/` (uv, package `maccabipedia`); the read API shares it (`api.md`). The wiki is only read, never written (D51).

## Folders

```
backend/src/maccabipedia/
  cli.py, paths.py, console.py   mp-data; repo_data_dir() / default_data_dir(); shared UTF-8 output
  api/                           the read API (api.md)
  text/names.py                  decode_entities, canonical_text, match_key (D45), fixture_text (D121)
  cargo/                         client, config (seasons, tables), snapshot
  domain/                        enums, models, rules, shelf, season_slug, squad...: what the build and the API share; imports nothing from dataset/ or api/
  dataset/                       ids, build, output (swap, recover, fall check), refusals, validate; tables/ one module per output table, no file access
data/
  raw/cargo/                     manifest.json and the files below
    games/ achievements/ players/  {f,b,v}_<table>/<1976-77>.json
    lookups/                     {f,b,v}_opponents, stadiums, competitions, profiles, title_games, songs
    season_pages/                {b,v}_season_pages.json
  chords/                        hand-written <wiki page id>.cho (below); absent = none
  ids.json                       the ID registry
  static/                        manifest.json, seasons.json, venues.json, people.json (shared), <sport>/... (below)
  static.new/, static.old/, ids.json.new   only while a build runs or crashed (git-ignored)
```

Everything else in `data/` is committed. Commands: `CLAUDE.md`, Layout. `--data-dir` defaults to `$MP_DATA_DIR` (empty counts as unset), else `<repo>/data`; `mp-api serve` reads the same variable. `refuse_inside_repo` always uses the checkout, never the variable; the tests point it nowhere (D111).

## Safe build (D109)

- **Order:** write `static.new/` and `ids.json.new` (never into the live `ids.json`), check `static.new/`, swap `static` to `static.old` and `static.new` to `static`, replace `ids.json` in one atomic step (a failure undoes the swap), delete `static.old/`. A build that fails before the swap changes nothing; a dry run swaps even after a failed check, since that is its purpose.
- **Crashes:** the next build runs `recover` first, putting `static.old/` back if `static/` is missing and deleting leftovers. After a crash between the swap and the registry replace the data is new and the registry old; the same raw files give the same IDs, and the static up-to-date test stops that state from being committed.
- **Windows:** a folder cannot be renamed while a program has a file in it open or a terminal stands in it; a refused rename is retried for 2 s, then the old folder is put back and the error names the folder to free.
- **Fall check:** counts, per sport, the seasons with a captain and with staff (`season_captains.json`, `season_staff.json`), new against the `static/` being replaced. Committed data: basketball captains 3 seasons, volleyball captains 1, staff 2; whole wiki 74 / 22 / 32 (basketball season pages fill no staff). Fewer than half stops the build before the swap; `--accept-fall` lets it through. No manifest field, so it compares counts and growing from the slice to the whole wiki passes.

## The whole wiki (D100, D101)

- **Export:** `export --seasons all` (default `slice`: the seasons in `config.py`) asks each games and titles table for its seasons and counts, stops on a label that is not `YYYY` / `YYYY/YY`, and refuses the repo's own `data/`. The manifest is saved after every file (write, then rename), so a killed run resumes. A file whose count differs from `COUNT(*)` is refetched.
- **Where:** a folder outside the repo (`maccabipedia-full-data/` beside it), from a copy of `data/ids.json`; its IDs are throwaway.
- **Measured (2026-12-22):** 8,729 games, 232,744 player rows; 373,910 rows in 1,043 files, about 1,085 requests, 25-30 minutes. Against the limits fixed before (D101): build 55 s (120), peak 770 MB (2 GB), disk 176 MB (250), packed 8 MB (50), largest file 2.5 MB (10), API start 20.5 s (30; 6.7 s since D112), memory 470 MB (1 GB), slowest answer 6 ms (50), largest response 30 KB (300). `mp-data check` 6.0 s (was 14.6).
- **Dry run:** `build --dry-run` needs a folder outside the repo. Strict and dry-run builds run **one path** and list the same problems; each stage leaves out the refused row and what hangs on it. The strict build writes nothing on a problem and stops after the read stage when that finds any (a damaged raw file only causes misleading follow-on problems); the dry run goes on, writes `static/`, runs the check, writes every refusal and warning to `<dir>/refusals.txt` and exits 1 if any refusal.
- **Refusal rules (D100):**
  - Cargo sends digits-only text as a number (`1937`, `2000`); text columns are read through `numeric_text` in `tables/common.py`.
  - Blank `HomeAway` is null (22 football games, 1923-1943); any other unknown value is refused.
  - Hour typos (`21"00`, `20L00`, `2000`) are read as the time they mean, with a warning. A game date more than a year outside its season's years is refused; outside the label's own years but within a year is a warning. Seasons sort by first year, then last (`1955` before `1955/56`).
  - A volleyball player row with no name, number or points is dropped with a warning; nameless with a value is refused. Goals of type 13 (disallowed) are not stored, like type 8.
  - A game competition with no unique lookup row refuses its games, except `NO_LOOKUP_UNOFFICIAL` (football `ידידות`, `משחקי הבכורה`). The four flags of **every** lookup row are checked, used or not.
  - Achievements: `edition` (`1966/67`) is the entry's own `Season` when it differs from its page's label; key `(season, competition, edition)`; a repeat without an edition is allowed only on a season page over two years (football 1966/68, basketball 1958/60). A season with titles and no games (football 1937/38, 1943; volleyball 1972/73, 1985/86) is kept.
  - Volleyball's lookup keeps its name in `CurrentName`.
- **Refused for now (Q1):** the four volleyball competitions `ליגה א`, `ליגה ב`, `ליגה ארצית`, `מגן ההתאחדות` have no lookup row, so the build refuses their 7 title entries and 1 game. The wiki is not edited for this (owner); our build gets a rule when the full data is committed. Not as official leagues: a league flag would show second-tier wins as "אליפות" and count two false doubles (1972/73, 1973/74).
- **Left on the wiki (warnings only):** goals not adding up in 114 football games, periods in 42 basketball and 4 volleyball games, 9 empty player lines, 5 hours, 9 dates outside the label.

## Raw snapshot

- Exactly what Cargo returns (still HTML-escaped): one file per games table and season, per achievements table and season, per lookup table and sport, per players table and season. Names are lowercase with a sport prefix (f, b, v).
- Every column of the table is fetched (`cargofields`) plus `_pageName`, `_pageID`, so adding a field later needs no re-export.
- Client: sequential, 1 s apart, paged by 500, 3 attempts, generic User-Agent (`CLAUDE.md`, Cargo lessons).
- `raw/cargo/manifest.json`: per file the table, sport, season (null for lookups), fields, query, rows and sha256, plus exporter version and time. `table` and `query` keep the Cargo table names. The build reads only the files the manifest lists, never `cargo/config.py`.

## Static JSON

The row shapes are the Pydantic models in `domain/models.py`. What the code cannot say:

- Table-shaped (D56): one row per record, references by ID, UTF-8, LF, indent 2, rows sorted by `id` (games by `played_on`, then `id`).
- Shared across sports: seasons (same span), venues (a hall is one place), people. Per sport: teams, competitions, games (a club's football and basketball teams differ; D59, D62). No `sport` field in any row; the folder is the sport.
- `competitions.json`: `shelf_rank` is null when a competition is on no shelf. `achievements.json` keeps the wiki's facts, unofficial entries included; `result` null is unknown or running; `edition` is null unless the wiki gives the entry's own year (D100); `won` is not stored (D58).
- `lineups`: the same columns in every sport (D60). `football/events`, `basketball|volleyball/player_lines` and `periods` exist for the sports that have them. `officials`: head coaches only, from the raw games' `CoachMaccabi` / `CoachOpponent`.
- `profiles.json`: `position` is one integer enum across sports (D102); details in "Squad data". `season_captains.json` and `season_staff.json` (basketball, volleyball): staff are names only, no person IDs.
- `manifest.json`: format version, raw manifest sha256, row counts per file, and `file_sha256`: the SHA-256 of every other static file by relative path.
- The display name comes from the sport's lookup when exactly one row matches, else from the game's value.

## ID registry (`data/ids.json`, D57)

| Kind | Key |
|---|---|
| game | `game:wiki:<_pageID>` |
| season | `season:1976/77` |
| venue | `venue:<match_key>` |
| team | `team:<sport>:<match_key>` |
| competition | `competition:<sport>:<match_key>` |

- One ID space for all kinds and sports, so an ID alone names a record (URLs, the future `entities.id`). The registry returns an existing ID; new keys get the next IDs in sorted key order, so the result does not depend on file order.
- IDs are never changed or reused. Commit `ids.json` with the data.
- Known limit: the registry refuses two keys sharing an ID; merges (D57) need that lifted (T11).

## Adding a season

1. Add it to `cargo/config.py` (sport and label); this also fetches its achievements.
2. `uv run mp-data export` (fetches only the missing files).
3. `uv run mp-data build`. It stops, listing by `_pageID`, any unknown enum value, bad hour, contradicting awarded score or `ResultOpt` mismatch; a new value is a decision (`decisions.md`), not a silent null.
4. Run the quality gate (no test pins a committed game, D111); commit `data/raw/`, `data/static/`, `data/ids.json`.

## Players, events and periods (D94-D96)

- **Export:** each sport's players table has no season column, so it is queried by `_pageID IN (...)` for that season's raw games, in chunks of 60, `order by=_pageID,_ID` (the wiki's order breaks minute ties). Periods and coaches are already in the raw games.
- **People (D95):** keys `person:<sport>:<match_key>` (Maccabi players, coaches) and `stub:<sport>:<match_key>` (opponents); the wiki's disambiguator stays in the name (`טל בן חיים (החלוץ)`).
- **Lineups:** keyed by `line`, unique per game. Football: one row per player with any event, `played` null, `goalkeeper` from the wiki's subtypes 111 (starter) / 211 (bench), number 0 and negative = null, event-only lines `starter` null. Basketball: `starter` null for a whole side with none flagged, `played` from `IsPlayed`, `goalkeeper` null, number 0 kept (a real shirt, 110 raw rows), negative null. Volleyball: `Team` 2 is the opponent, `starter` null, a duplicate name with two numbers kept as two lines. Awarded games have no player rows.
- **Events:** goal / assist / yellow / second_yellow / red / sub_in / sub_out; `how` penalty / own_goal / header / free_kick / null (goal subtypes 30-39 are one known table; only 32 header, 33 own goal, 34 free kick and 35 penalty set `how`); minute 0 becomes null. A goal comes from type 3 only (a penalty goal's companion row is not a second goal). An unknown type or subtype stops the build, listing page IDs.
- **Player lines:** basketball null points with minutes become 0; volleyball null is 0 when any player of the side has points, else null for the whole side (names-only seasons).
- **Periods:** half / quarter / overtime / set / golden_set. Written only when every period of the game is known and they add up: to the score in basketball, to the sets count and the points totals in volleyball; `TotalSets*` leaves the golden set out and `TotalPoints*` includes its points (measured on the wiki's 5 golden-set games), and the check does the same. When they do not add up (e.g. basketball 52234's halves) no periods are written and the build warns; it never fails on them, nor on goals that do not add up.

## Squad data (D102, D103)

- **Export (read only, about 10 requests):** each sport's profile table whole to `raw/cargo/lookups/{f,b,v}_profiles.json`; the wikitext of every basketball and volleyball season page (`api.php`, `prop=revisions`, 50 titles a request) to `raw/cargo/season_pages/` (a pseudo-table `season_pages` in the manifest). Football pages are not fetched: no staff or captain in any.
- **Matching:** Maccabi people only (coaches too), same sport, the page name without its prefix, by `match_key`. No match is no row and one warning per sport with the count (whole wiki: football 798 of 989, basketball 405 of 440, volleyball 269 of 283); two pages for one key stop the build.
- **Positions:** the wiki's `MainPosition` codes map to one enum (`domain/squad.py`): football 1-4 goalkeeper, defender, midfielder, attacker; basketball 1, 3, 5 guard, forward, center; volleyball 1-5 libero, outside hitter, setter, middle blocker, opposite. Empty is null; an unknown code is null with a warning.
- **Season page text:** `קפטן` / `קפטנים` (commas) and `צוות מקצועי` (`name^role`, commas), parsed in `tables/season_pages.py`. A captain not in the season's lineups is a warning and left out. Staff exist only in volleyball pages (33 of 53 seasons); the head coach comes from the games, so a staff row with a head-coach role is dropped in the API. Football captains are derived from the lineups (`games.md`).
- **Personal details:** read from the same profile rows. Empty is null; `foot` (football only) is the wiki's `PreferFoot` code, 1 right, 2 left, 3 both. `birth_date` / `death_date` hold only what is known: `1987-07-25`, or `1909` when `DoB__precision` is 3 (year only: 17 births, 4 deaths); any other precision or shape stops the build. `height_cm` is whole cm from 100 to 250, else the build stops. A page stored twice (21) whose rows differ in a detail (only דוד פריש, birth year) gets null there with a warning; a differing position or flag stops the build.
- **Not stored:** captains from the lineups, games played, numbers, top scorers: derived (D58, D103).

## Title games (D106)

- **Export (read only, 3 requests):** each sport's wiki category `משחקי זכייה בתואר (כדורגל / כדורסל / כדורעף)` by `api.php list=categorymembers` (500 a page, follows `continue`) to `raw/cargo/lookups/{f,b,v}_title_games.json`: one file per sport, not per season; manifest table `title_games`, season null.
- **An empty category stops the export** (a missing one also answers 200 with no members), as does a member that is not a page (games moved to a subcategory): nothing is written, so a badge never vanishes quietly. The build likewise stops on a sport whose file is missing or empty.
- **Build:** a game is a title game when its page ID is in its sport's file; `won_title` is written on every game. Members that are not among our games are one warning per sport with the count.
- **Output:** stdout and stderr are forced to UTF-8 (`console.py`): the warnings hold Hebrew and a Windows console may be cp1252.
- **Gaps list (warnings, for the owner):** a won title (`shelf.is_won`, unofficial too) of a season and competition (`match_key`) with no marked game, and a marked game with no such title. Whole wiki: 74 and 3. An export made before D106 needs a new `export --seasons all` for the 3 files (T32): 175 title games (73 / 72 / 30).

## Season titles (D83)

Every shelf rule is in `domain/shelf.py`, the one filter and order for every store (`api.md`). Order is a fact of the competition (`shelf_rank`, the agreed importance groups): it reproduces the written order of official entries on all 226 season pages with `|הישגים=`; Cargo row order does not (volleyball 1991/92). Won is the result exactly `זכיה`, the only won word on the wiki; empty and `לא ידוע` are null; a league is the wiki's `League` flag.

- The build **stops**, listing all problems, on: a competition with no unique lookup row (its official flag is unknown, never guessed); an official competition not in `SHELF_ORDER`; a ranked competition that is not official; a result that looks like a title but is not `זכיה` (contains `זכי`, `אליפות`, `אלוף`, or is `מקום 1`); a season that differs from the file's; the same competition twice in a season (unless it has an `edition`, or the page covers over two years: D100).

## Songs (T49, D127-D129)

- **Export:** the song pages' wikitext, not Cargo columns, because Cargo lacks "על השיר", the original song's link, the win season, the performer, the source link and the extras. Cargo `Songs` (`BranchId` 1001 / 1002 / 1003) gives only the page IDs; `wikitext` comes by `pageids`, 50 a request, into `lookups/{f,b,v}_songs.json`. It stops when the lists miss `COUNT(*)` or a page.
- **Parser** (`text/wikitext.py`): a whitelist, no HTML ever. Anything else (unknown template parameter or tag, a note whose quote is not in the words, a malformed video link) is a build warning, never a refusal. A video with an 11-character ID fixed where clear (`?si=` tails), else dropped.
- **Typos read as meant:** `קישור שיר מקור`, `שם ארגון`; `שנת זכיה` is `עונת זכיה`.
- **Static:** `<sport>/songs.json`; IDs `song:wiki:<_pageID>`; `FORMAT_VERSION` 3. Links stay wiki titles (`api.md`).
- **Lyrics are in `data/` (D127):** copyright text in a repo that D27 calls public. It is private today; the owner decides before it is ever made public.
- **Chord files (D129):** `data/chords/<wiki page id>.cho`, written by hand (none for real songs yet). The song's whole words, one line each, an empty line between stanzas, with `[Am]` before the word it stands over; `{define: Am x02210}` gives a chord shape (six frets, low E first, `x` = not played); `{start_of_tab}` ... `{end_of_tab}` holds tab lines as they are. With the marks removed the words must equal the wiki's, else the build warns and the song has no chords (never chords over the wrong words); an unknown `{directive}` is the same. `test_static_up_to_date.py` copies the folder too.
- **Counts:** 482 songs; 52 with more videos, because page 274's one extra link has a 10-character ID.

## Quality gate

- `build` and `check` run the row rules in `dataset/validate.py` (models with `extra="forbid"`, references inside the game's own sport, unique IDs, enums, awarded pairs, achievements, manifest counts); the files on disk must be exactly the manifest's `file_sha256` keys (an extra file fails, `Thumbs.db` too). `build` also checks the derived result against `ResultOpt`. A damaged JSON file is one listed problem and the rest is still checked. The field order is guarded by the hash and `test_static_up_to_date.py`, not by `check`.
- **What the API start covers (D112):** `mp-api serve` runs only the manifest part (`validate.check_files`: manifest, format version, every file's hash) and then parses each file with its model; the row rules are `build`'s and CI's `mp-data check`. A file that does not fit its model gives one line with the file, the count, the first bad row and field. A single-file table missing from both disk and manifest is refused; a season file or table folder missing from both is not noticed, so adding a table raises `FORMAT_VERSION`; row models have no defaults (`conventions.md`). Hand edits that also fix the manifest may start the API with rows that break a rule.
- **Test data (D111):** a small raw fixture (`backend/tests/dataset/fixtures/`) and a **sample** built from it in code (`tests/sample.py`) are built once a session; the store contract tests and the squad and app tests run on the sample. `test_real_data.py` checks the committed data by invariants only; `test_static_up_to_date.py` rebuilds the committed raw and expects byte-identical `data/static/`. These two are the only tests that read `data/`; elsewhere `MP_DATA_DIR` points nowhere.

## The first slice (D50-D53)

Source: Cargo, read only; snapshots, not a sync. Football 1976/77, 1993/94, 2021/22; basketball 1976/77, 2011/12, 2025/26; volleyball 1976/77, 1997/98, 2022/23: chosen for variety (competitions, home / away / neutral, venues, old seasons with gaps). The slice stays committed until the owner decides (D101).
